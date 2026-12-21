/* MBL registration: progressive steps, explicit offline storage, verified receipts. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const form = $('registrationForm');
  if (!form) return;
  const fields = ['teamName', 'captainEmail', 'contactNumber', 'captainName', 'captainMlbbId', 'player1', 'player2', 'player3', 'player4', 'player5', 'sub1', 'sub2', 'coachName'];
  const checks = ['paymentConfirmed', 'ageConfirmed', 'rulesAccepted', 'privacyAccepted'];
  const optional = new Set(['sub1', 'sub2', 'coachName']);
  const statuses = new Set(['Pending review', 'Confirmed', 'Waitlisted', 'Declined']);
  const fileInput = $('paymentScreenshot');
  const panels = [...form.querySelectorAll('section[data-step]')].sort((a, b) => Number(a.dataset.step) - Number(b.dataset.step));
  const guided = panels.length === 4 && panels.every((panel, i) => Number(panel.dataset.step) === i + 1);
  const titles = ['Team & captain', 'Player line-up', 'Payment proof', 'Review & submit'];
  const captions = ['Tell us who will represent your squad.', 'Five starters and one optional free substitute or coach.', 'Upload a clear image of your completed payment.', 'Check your entry and confirm the declarations.'];
  let currentStep = 1;
  let seasonSettings = null;
  let seasonLoadFailed = false;
  const price = () => seasonSettings ? Number(seasonSettings.feePerPlayer) : 0;
  // Season 2+ always bills only the five starters. An optional member is free.
  const calculatedFee = () => 5 * price();
  const registrationOpen = () => seasonSettings && seasonSettings.status === 'open' && !seasonLoadFailed;
  function enforceAvailability() {
    if ($('submitBtn')) $('submitBtn').disabled = busy || !registrationOpen();
    if ($('saveOffline')) $('saveOffline').disabled = busy || !registrationOpen() || !offlineReady;
  }
  let lastPayload = null;
  let lastSnapshot = '';
  let lastFile = null;
  let uncertain = false;
  let busy = false;
  let previewURL = null;
  let receipt = null;
  let dirty = false;
  let offlineReady = true;
  let disabledStates = new Map();
  const text = (id, value) => { if ($(id)) $(id).textContent = value; };
  const value = name => (form.elements.namedItem(name)?.value || '').trim();
  // Keep the old Google Sheet columns (sub1, sub2, coachName) for compatibility.
  // The visitor chooses ONE free additional person and the form maps that choice.
  let lastOptionalRole = '';
  function syncOptionalMember() {
    const role = value('optionalRole');
    const wrap = $('optionalMemberNameWrap');
    const input = $('optionalMemberName');
    if (role !== lastOptionalRole) {
      if (lastOptionalRole && input) input.value = ''; // Never reuse a substitute's name as a coach name.
      lastOptionalRole = role;
    }
    const name = value('optionalMemberName');
    if (wrap) wrap.hidden = !role;
    if (input) {
      input.required = !!role;
      if (input.setCustomValidity) input.setCustomValidity('');
      input.placeholder = role === 'coach' ? 'Coach full name' : 'Substitute in-game name';
    }
    if ($('sub1')) $('sub1').value = role === 'substitute' ? name : '';
    if ($('coachName')) $('coachName').value = role === 'coach' ? name : '';
    if ($('sub2')) $('sub2').value = ''; // Legacy column retained but never used.
  }
  const uuid = () => {
    if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
    if (!globalThis.crypto?.getRandomValues) throw new Error('This browser cannot create a secure reference. Open the official HTTPS website in a current browser.');
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  };
  const el = (tag, content, className) => {
    const node = document.createElement(tag);
    if (content !== undefined) node.textContent = content;
    if (className) node.className = className;
    return node;
  };
  const displayTime = iso => new Intl.DateTimeFormat('en-NZ', {timeZone: 'Pacific/Auckland', dateStyle: 'medium', timeStyle: 'short'}).format(new Date(iso));
  function announce(message, kind = '', focus = false) {
    const status = $('status');
    if (!status) return;
    status.className = `reg-status ${kind}`.trim();
    status.textContent = message;
    if (focus && message) { status.tabIndex = -1; status.focus({preventScroll: true}); status.scrollIntoView({block: 'nearest', behavior: 'smooth'}); }
  }
  function setBusy(next) {
    busy = next;
    form.setAttribute('aria-busy', String(next));
    if (next) {
      disabledStates = new Map();
      const controls = new Set([...form.querySelectorAll('input, textarea, select, button'), ...document.querySelectorAll('[data-step-goto]'), ...[$('syncBtn'), $('newRegistration')].filter(Boolean)]);
      controls.forEach(control => { disabledStates.set(control, control.disabled); control.disabled = true; });
      text('submitBtn', 'Submitting…');
    } else {
      disabledStates.forEach((wasDisabled, control) => { control.disabled = wasDisabled; });
      disabledStates.clear();
      text('submitBtn', 'Submit registration');
      enforceAvailability();
    }
  }
  // Keep the original website's one-click bank transfer copy buttons.
  function updateBankReference(){
    const e=$('bankTeamReference');if(e)e.textContent=value('teamName')||'[YOUR TEAM NAME]';
    const button=document.querySelector?.('[data-bank-copy="bankTeamReference"]');
    if(button)button.disabled=!value('teamName') || !registrationOpen();
  }
  async function copyBankDetail(button){
    const target=$(button.dataset.bankCopy||''); if(!target||button.disabled)return;
    const content=target.textContent.trim(),status=$('paymentCopyStatus');
    if(!content||content==='[YOUR TEAM NAME]'||content==='—')return;
    try {
      if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(content);
      else {
        const t=document.createElement('textarea');t.value=content;t.style.position='fixed';t.style.opacity='0';document.body.append(t);t.focus();t.select();
        const ok=document.execCommand('copy');t.remove();if(!ok)throw Error('Clipboard unavailable');
      }
      if(status)status.textContent='Payment detail copied.';
      document.querySelectorAll('[data-bank-copy]').forEach(x=>x.textContent=x===button?'Copied':'Copy');
    }catch{if(status)status.textContent='Copy unavailable. Select and copy the value manually.';}
  }
  document.querySelectorAll('[data-bank-copy]').forEach(button=>button.addEventListener('click',()=>void copyBankDetail(button)));
  function updateFee() {
    updateBankReference();
    const count = 5;
    const total = seasonSettings ? `NZ$${calculatedFee().toLocaleString('en-NZ')}` : seasonLoadFailed ? 'Unavailable' : 'Checking fee…';
    text('feeTotal', total);
    text('sidebarFee', total);
    text('feeDetail', seasonSettings ? `5 starters × NZ$${price()} = NZ$${calculatedFee().toLocaleString('en-NZ')}. One substitute or coach is free. ${seasonSettings.status === 'open'?'Use verified payment details below.':'Registration is not open.'}` : 'Checking official fee for the active season.');
    text('playerCount', `${count} players`);
  }
  function renderReview() {
    const target = $('reviewSummary');
    if (!target) return;
    const list = el('dl', undefined, 'review-grid');
    const file = fileInput.files?.[0];
    const pairs = [
      ['Team', value('teamName') || 'Not entered'], ['Captain', value('captainName') || 'Not entered'],
      ['Email', value('captainEmail') || 'Not entered'], ['Phone', value('contactNumber') || 'Not entered'],
      ['Captain MLBB ID', value('captainMlbbId') || 'Not entered'],
      ['Main players', [1, 2, 3, 4, 5].map(i => value(`player${i}`) || `Player ${i} missing`).join(', ')],
      ['Optional free member', value('sub1') ? `Substitute: ${value('sub1')}` : value('coachName') ? `Coach: ${value('coachName')}` : 'None'],
      ['Estimated team fee', seasonSettings ? `NZ$${calculatedFee().toLocaleString('en-NZ')}` : 'Fee unavailable'],
      ['Payment image', file?.name || 'Not attached']
    ];
    pairs.forEach(([label, content]) => { const row = el('div'); row.append(el('dt', label), el('dd', content)); list.append(row); });
    target.replaceChildren(list);
  }
  function goToStep(step, focus = true) {
    if (!guided) return;
    currentStep = Math.max(1, Math.min(4, step));
    panels.forEach(panel => { panel.hidden = Number(panel.dataset.step) !== currentStep; });
    document.querySelectorAll('[data-step-goto]').forEach(button => {
      const index = Number(button.dataset.stepGoto);
      button.classList.toggle('active', index === currentStep);
      button.classList.toggle('complete', index < currentStep);
      if (index === currentStep) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    text('stepTitle', titles[currentStep - 1]);
    text('stepCaption', captions[currentStep - 1]);
    text('stepProgress', `Step ${currentStep} of 4`);
    form.dataset.currentStep = String(currentStep);
    if (currentStep === 4) renderReview();
    if (focus) {
      const heading = panels[currentStep - 1].querySelector('h2, h3');
      if (heading) { heading.tabIndex = -1; heading.focus({preventScroll: true}); }
      ($('registrationSteps') || panels[currentStep - 1]).scrollIntoView({block: 'start', behavior: 'smooth'});
    }
  }
  function setFileError(message) {
    fileInput.setCustomValidity(message);
    if (message) fileInput.setAttribute('aria-invalid', 'true');
    else fileInput.removeAttribute('aria-invalid');
    text('paymentError', message);
    if ($('paymentError')) $('paymentError').hidden = !message;
  }
  function fileError(file) {
    if (!file) return 'Attach your payment screenshot to continue.';
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return 'Choose a PNG, JPG/JPEG or WebP image.';
    if (!file.size || file.size > 8 * 1024 * 1024) return 'Choose a non-empty payment image no larger than 8 MB.';
    return '';
  }
  function checkControl(control) {
    if (fields.includes(control.name)) control.setCustomValidity(!optional.has(control.name) && !control.value.trim() ? 'Please complete this field.' : '');
    if (control.name === 'optionalMemberName') control.setCustomValidity(value('optionalRole') && !control.value.trim() ? 'Enter the name of your optional member.' : '');
    if (control === fileInput) setFileError(fileError(fileInput.files?.[0]));
    const valid = control.checkValidity();
    if (valid) control.removeAttribute('aria-invalid');
    return valid;
  }
  function validate(scope = form) {
    const controls = [...scope.querySelectorAll('input, select, textarea')];
    const invalid = controls.find(control => !control.disabled && !checkControl(control));
    if (!invalid) return true;
    const step = invalid.closest('[data-step]');
    if (guided && step) goToStep(Number(step.dataset.step), false);
    invalid.setAttribute('aria-invalid', 'true');
    invalid.reportValidity();
    invalid.focus();
    return false;
  }
  function navigate(step) {
    if (busy) return;
    if (step > currentStep) {
      for (let i = 0; i < step - 1; i++) if (!validate(panels[i])) return;
    }
    announce('');
    goToStep(step);
  }
  if (guided) {
    form.noValidate = true;
    if ($('registrationSteps')) $('registrationSteps').hidden = false;
    form.querySelectorAll('.wizard-controls, [data-step-next], [data-step-prev]').forEach(control => { control.hidden = false; });
    document.querySelectorAll('[data-step-goto]').forEach(button => button.addEventListener('click', () => navigate(Number(button.dataset.stepGoto))));
    form.querySelectorAll('[data-step-next]').forEach(button => button.addEventListener('click', () => navigate(currentStep + 1)));
    form.querySelectorAll('[data-step-prev]').forEach(button => button.addEventListener('click', () => navigate(currentStep - 1)));
    goToStep(1, false);
  }
  form.addEventListener('input', event => {
    if (busy) return;
    dirty = true;
    const target = event.target;
    if (fields.includes(target.name)) { target.setCustomValidity(''); target.removeAttribute('aria-invalid'); }
    syncOptionalMember();
    updateFee();
  });
  form.addEventListener('change', event => {
    if (!busy && (event.target.id === 'optionalRole' || event.target.id === 'optionalMemberName')) {
      dirty = true; syncOptionalMember(); updateFee();
    }
  });
  function clearPreview() {
    if (previewURL) URL.revokeObjectURL(previewURL);
    previewURL = null;
    if ($('paymentPreview')) { $('paymentPreview').hidden = true; $('paymentPreview').replaceChildren(); }
  }
  fileInput.addEventListener('change', () => {
    dirty = true;
    clearPreview();
    const file = fileInput.files?.[0];
    const error = fileError(file);
    setFileError(error);
    text('paymentFilename', file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MB` : 'No image selected');
    if (error) return;
    const image = el('img'); image.alt = 'Your uploaded payment screenshot';
    previewURL = URL.createObjectURL(file); image.src = previewURL;
    if ($('paymentPreview')) { $('paymentPreview').append(image); $('paymentPreview').hidden = false; }
    announce('');
  });
  function readFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => { const result = String(reader.result); const comma = result.indexOf(','); if (comma < 0) reject(new Error('Could not read the payment image.')); else resolve(result.slice(comma + 1)); };
      reader.onerror = () => reject(new Error('Could not read the payment image. Select the file again.'));
      reader.onabort = () => reject(new Error('Reading the payment image was interrupted.'));
      reader.readAsDataURL(file);
    });
  }
  function capture() {
    if (value('website')) throw new Error('Unable to accept this submission. Contact the organiser.');
    syncOptionalMember();
    const payload = {website: ''};
    fields.forEach(name => { payload[name] = value(name); });
    if (payload.sub2 || (payload.sub1 && payload.coachName)) throw new Error('Only one free optional member is allowed: substitute OR coach.');
    checks.forEach(name => { payload[name] = form.elements.namedItem(name).checked; });
    const file = fileInput.files?.[0];
    const error = fileError(file);
    if (error) throw new Error(error);
    payload.paymentScreenshotFileName = file.name;
    payload.paymentScreenshotContentType = file.type;
    if (!registrationOpen()) throw new Error('Registration is not open. Refresh to check the active season.');
    payload.seasonId = String(seasonSettings.seasonId);
    payload.expectedFeePerPlayer = price();
    return {payload, file, snapshot: JSON.stringify(payload)};
  }
  async function collect(captured) {
    const {payload, file, snapshot} = captured;
    if (lastPayload && lastSnapshot === snapshot && lastFile === file) return lastPayload;
    // Keep one reference after an ambiguous response. A changed retry must be
    // rejected server-side, not silently become a second registration.
    const registrationId = uncertain && lastPayload ? lastPayload.registrationId : uuid();
    const result = {...payload, registrationId, paymentScreenshotBase64: await readFile(file)};
    lastPayload = result; lastSnapshot = snapshot; lastFile = file;
    return result;
  }
  async function send(payload) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 90000);
    let response;
    try {
      response = await fetch('/api/registrations', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload), signal: controller.signal});
      let data;
      try { data = await response.json(); } catch { throw new Error('A receipt was not returned. Retry this same reference or save the entry offline.'); }
      if (!response.ok) {
        const error = new Error(data.error || 'The registration has not been confirmed. Retry the same reference.');
        error.definite = [400, 413, 415].includes(response.status);
        if (response.status === 409) error.message += ' Keep this reference and contact mbl@bagsiclaw.co.nz before starting another entry.';
        throw error;
      }
      if (data.registrationId !== payload.registrationId || !statuses.has(data.status) || !data.receivedAt || Number.isNaN(Date.parse(data.receivedAt))) {
        throw new Error('The server did not return a valid receipt. Retry the same reference; do not start a second entry.');
      }
      return data;
    } catch (error) {
      if (error.name === 'AbortError') throw new Error('The connection timed out before a receipt arrived. Retry the same reference or save it offline.');
      if (error instanceof TypeError) throw new Error('Cannot reach the registration service. Your form is still here. Save it offline to keep it on this device.');
      throw error;
    } finally { clearTimeout(timeout); }
  }
  function resetForm() {
    form.reset();
    fields.forEach(name => { const control = form.elements.namedItem(name); control.setCustomValidity(''); control.removeAttribute('aria-invalid'); });
    checks.forEach(name => form.elements.namedItem(name).removeAttribute('aria-invalid'));
    lastPayload = null; lastSnapshot = ''; lastFile = null; uncertain = false; dirty = false;
    clearPreview(); setFileError(''); text('paymentFilename', 'No image selected'); syncOptionalMember(); updateFee(); goToStep(1, false);
  }
  function receiptEmail(metadata, captainEmail) {
    const recipient = String(captainEmail || '').trim();
    const states = new Set(['sent', 'queued', 'unknown', 'cancelled', 'not_queued', 'not_configured']);
    const verified = metadata && typeof metadata === 'object' && states.has(metadata.status) && typeof metadata.to === 'string' && metadata.to.trim().toLowerCase() === recipient.toLowerCase();
    const status = verified ? metadata.status : 'unavailable';
    const labels = {sent: 'Sent', queued: 'Queued for sending', unknown: 'Send result needs review', cancelled: 'Email cancelled', not_queued: 'Not queued', not_configured: 'Email setup incomplete', unavailable: 'Email status unavailable'};
    const notes = {
      sent: `A registration receipt was sent to ${recipient}. Check your inbox and junk folder. Inbox delivery is not verified.`,
      queued: `Your registration is saved. The receipt email to ${recipient} is queued for sending; keep the reference shown here.`,
      unknown: `Your registration is saved. The send result for ${recipient} could not be verified and needs organiser review. Keep this reference; do not submit another registration just to request an email.`,
      cancelled: 'Your registration is saved, but its receipt email was cancelled. Keep this reference and contact the organiser if you need a copy.',
      not_queued: 'Your registration is saved, but no receipt email has been queued. Keep this reference and contact the organiser if you need a copy.',
      not_configured: 'Your registration is saved. The organiser still needs to complete email setup; keep this reference as your receipt.',
      unavailable: 'Your registration is saved. Email status could not be verified for the captain’s address; keep this reference as your receipt.'
    };
    return {status, to: recipient, label: labels[status], note: notes[status], sentAt: verified && typeof metadata.sentAt === 'string' && !Number.isNaN(Date.parse(metadata.sentAt)) ? metadata.sentAt : ''};
  }
  function showReceipt(payload, result) {
    receipt = {team: payload.teamName, reference: result.registrationId, status: result.status, receivedAt: result.receivedAt, seasonId:result.seasonId||payload.seasonId, totalFee:result.totalFee??calculatedFee(), email: receiptEmail(result.email?.receipt, payload.captainEmail)};
    text('receiptFee', 'NZ$'+Number(receipt.totalFee).toLocaleString('en-NZ'));
    text('receiptReference', receipt.reference); text('receiptTeam', receipt.team); text('receiptStatus', receipt.status);
    text('receiptReceivedAt', `${displayTime(receipt.receivedAt)} NZ time`);
    text('receiptEmailAddress', receipt.email.to); text('receiptEmailStatus', receipt.email.label); text('receiptEmailNote', receipt.email.note);
    if ($('receiptEmailStatus')) $('receiptEmailStatus').dataset.state = receipt.email.status;
    if ($('receipt')) {
      renderReceiptPNG(receipt);
      $('receipt').hidden = false; $('receipt').tabIndex = -1;
      form.hidden = true; if ($('registrationSteps')) $('registrationSteps').hidden = true;
      $('receipt').focus({preventScroll: true}); $('receipt').scrollIntoView({block: 'start', behavior: 'smooth'});
    } else announce(`Registration received. Reference: ${receipt.reference}\nStatus: ${receipt.status}. Your payment and place are subject to organiser review.\n${receipt.email.note}`, 'success', true);
  }
  $('newRegistration')?.addEventListener('click', () => {
    if (busy) return;
    if ($('receipt')) $('receipt').hidden = true;
    form.hidden = false; if (guided && $('registrationSteps')) $('registrationSteps').hidden = false;
    if($('receiptImagePanel')){$('receiptImagePanel').hidden=true;$('receiptImagePanel').open=false;}
    if($('receiptImage'))$('receiptImage').removeAttribute('src');
    if($('downloadReceipt')){$('downloadReceipt').hidden=true;$('downloadReceipt').removeAttribute('href');}
    receipt = null; announce(''); goToStep(1);
  });
  // Build a real PNG from the returned receipt, without uploading contact details again.
  function renderReceiptPNG(entry) {
    const link=$('downloadReceipt');
    if(!link || !$('receiptImage') || !$('receiptImagePanel'))return;
    try {
      const sheet=el('canvas');
      sheet.width=1200;
      const ctx=sheet.getContext('2d');
      if(!ctx)throw Error('Canvas unavailable');
      const rows=[
        ['Team',entry.team],['Registration reference',entry.reference],
        ['Received in New Zealand',displayTime(entry.receivedAt)],
        ['Review status',entry.status],['Recorded team fee','NZ$'+Number(entry.totalFee).toLocaleString('en-NZ')],
        ['Captain email',entry.email.to],['Receipt email',entry.email.label],
      ];
      const lines=(value,font)=>{
        ctx.font=font;
        const out=[]; let line='';
        for(const ch of String(value)){
          if(ctx.measureText(line+ch).width>1040){out.push(line);line='';}
          line+=ch;
        }
        out.push(line);return out;
      };
      const valueFont='bold 35px Arial, sans-serif';
      const wrapped=rows.map(([label,val])=>[label,lines(val,valueFont)]);
      const bottom=wrapped.reduce((v,[,arr])=>v+90+arr.length*46,245);
      sheet.height=bottom+230;
      const type=(word,x,y,font,color)=>{ctx.font=font;ctx.fillStyle=color;ctx.fillText(word,x,y);};
      ctx.fillStyle='white';ctx.fillRect(0,0,sheet.width,sheet.height);
      ctx.fillStyle='#0d388e';ctx.fillRect(0,0,810,18);
      ctx.fillStyle='#da1436';ctx.fillRect(810,0,390,18);
      type('MBL    /    BAGSIC LAW LEAGUE    /    SEASON '+entry.seasonId,80,105,'bold 29px Arial','#da1436');
      type('Registration receipt',80,190,'bold 64px Arial','#0a2967');
      let y=245;
      for (const [label,parts] of wrapped) {
        ctx.fillStyle='#d4dfef';ctx.fillRect(80,y,1040,2);
        type(label.toUpperCase(),80,y+44,'bold 23px Arial','#415b82');
        y+=92;
        for(const line of parts){type(line,80,y,valueFont,'#0a2967'); y+=46;}
        y-=2;
      }
      type('This receipt records your entry. It is not proof of approval.',80,bottom+50,'bold 28px Arial','#da1436');
      type('The organisers review your team and payment separately.',80,bottom+101,'28px Arial','#0a2967');
      type('mbl@bagsiclaw.co.nz',80,bottom+163,'bold 28px Arial','#0d388e');
      const url=sheet.toDataURL('image/png');
      if(!url.startsWith('data:image/png;base64,iVBORw0KGgo'))throw Error('PNG unavailable');
      link.href=url;
      link.download='MBL-receipt-'+entry.reference+'.png';
      link.hidden=false;
      $('receiptImage').src=url;
      $('receiptImagePanel').hidden=false;
    }catch{
      const panel=$('receiptImagePanel');
      // A failed image conversion does not change the registration or the email status.
      if(typeof panel?.insertAdjacentText==='function')panel.insertAdjacentText('beforebegin','PNG unavailable. Take a screenshot of your receipt before closing this page.');
    }
  }
  function openDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error('Offline storage is not available in this browser.')); return; }
      let request;
      try { request = indexedDB.open('mbl-offline-v1', 1); } catch { reject(new Error('This browser is blocking offline storage.')); return; }
      request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains('pending')) request.result.createObjectStore('pending', {keyPath: 'registrationId'}); };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('Offline storage could not be opened. Keep this page open and try another trusted browser.'));
      request.onblocked = () => reject(new Error('Close other MBL tabs and try saving offline again.'));
    });
  }
  async function dbOp(mode, operation) {
    const db = await openDB();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('pending', mode);
        const request = operation(tx.objectStore('pending'));
        tx.oncomplete = () => resolve(request.result);
        tx.onerror = tx.onabort = () => reject(new Error('The device could not save this entry. Your form has been kept; free some browser storage or submit when connected.'));
      });
    } finally { db.close(); }
  }
  const all = () => dbOp('readonly', store => store.getAll());
  const put = payload => dbOp('readwrite', store => store.put(payload));
  const remove = id => dbOp('readwrite', store => store.delete(id));
  async function refreshQueue() {
    const entries = await all();
    offlineReady = true;
    if ($('queuePanel')) $('queuePanel').hidden = !entries.length;
    if ($('queueList')) $('queueList').replaceChildren();
    text('queueSummary', `${entries.length} ${entries.length === 1 ? 'entry needs' : 'entries need'} a server receipt. Keep this browser data until sync succeeds.`);
    entries.forEach(payload => {
      const row = el('div', undefined, 'queue-row');
      const detail = el('div'); detail.append(el('strong', String(payload.teamName || 'Saved team')), el('small', String(payload.registrationId || 'Reference unavailable')));
      const button = el('button', 'Delete local copy', 'btn secondary'); button.type = 'button';
      button.addEventListener('click', async () => {
        if (busy || !confirm(`Delete the saved copy for ${payload.teamName}? An entry without a server receipt may be lost permanently.`)) return;
        try { await remove(payload.registrationId); await refreshQueue(); text('queueStatus', 'Local copy deleted.'); } catch (error) { text('queueStatus', error.message); }
      });
      row.append(detail, button); $('queueList')?.append(row);
    });
    return entries;
  }
  function connectivity() {
    text('offlineStatus', navigator.onLine ? 'Online submissions require a receipt from the registration service.' : 'You appear to be offline. Save your completed entry on this device, then sync when connected.');
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    if (!registrationOpen()) { announce('Registration is closed or the active season and fee could not be verified. Please refresh the page.', 'error', true); return; }
    if (guided && currentStep < 4) { navigate(currentStep + 1); return; }
    if (!validate()) return;
    let captured;
    try { captured = capture(); } catch (error) { announce(error.message, 'error', true); return; }
    setBusy(true); announce('Sending your registration and payment proof. Please keep this page open.');
    try {
      const payload = await collect(captured);
      uncertain = true;
      const result = await send(payload);
      let cleanup = '';
      try { await remove(payload.registrationId); await refreshQueue(); } catch { cleanup = 'Your entry was received. A local copy could not be cleared; syncing it again safely reuses the same reference.'; }
      resetForm(); announce(cleanup, cleanup ? 'success' : ''); showReceipt(payload, result);
    } catch (error) {
      if (error.definite) uncertain = false;
      announce(error.message, 'error', true);
    } finally { setBusy(false); }
  });
  $('saveOffline')?.addEventListener('click', async () => {
    if (busy || !validate()) return;
    if (!registrationOpen()) { announce('The current registration season is not open. Refresh the page.', 'error', true); return; }
    if (!confirm('Save your team contact details and payment screenshot in this browser? Use a trusted device. This is not submitted until you sync and receive a receipt.')) return;
    let captured;
    try { captured = capture(); } catch (error) { announce(error.message, 'error', true); return; }
    setBusy(true); announce('Saving on this device…');
    try {
      const payload = await collect(captured);
      await put(payload);
      resetForm();
      try { await refreshQueue(); } catch { if ($('queuePanel')) $('queuePanel').hidden = false; }
      announce(`Saved on this device. Reference: ${payload.registrationId}\nA server receipt is still needed. No email is sent from an offline-only entry. Select Sync saved registrations when connected.`, 'success', true);
      $('queuePanel')?.scrollIntoView({block: 'nearest', behavior: 'smooth'});
    } catch (error) { announce(error.message || 'Offline save failed. Keep this page open.', 'error', true); }
    finally { setBusy(false); }
  });
  $('syncBtn')?.addEventListener('click', async () => {
    if (busy) return;
    setBusy(true); text('queueStatus', 'Syncing saved entries. Please keep this page open.');
    const received = [], pending = [], retained = [], emailUpdates = [];
    try {
      const entries = await all();
      for (const payload of entries) {
        try {
          const result = await send(payload);
          received.push(`${payload.teamName} (${result.registrationId})`);
          const email = receiptEmail(result.email?.receipt, payload.captainEmail);
          emailUpdates.push(`${payload.teamName}: ${email.label.toLowerCase()} for ${email.to}.`);
          try { await remove(payload.registrationId); } catch { retained.push(payload.teamName); }
        } catch (error) { pending.push(`${payload.teamName}: ${error.message}`); }
      }
      await refreshQueue();
      const parts = [received.length ? `${received.length} ${received.length === 1 ? 'registration received' : 'registrations received'}: ${received.join('; ')}.` : 'No new receipts received.'];
      if (emailUpdates.length) parts.push(`Receipt email status: ${emailUpdates.join(' ')}`);
      if (pending.length) parts.push(`Still saved locally: ${pending.join(' | ')}`);
      if (retained.length) parts.push(`Received, but local copies could not be removed: ${retained.join(', ')}. A retry safely reuses their references.`);
      const message = parts.join('\n');
      text('queueStatus', message); announce(message, pending.length ? 'error' : 'success', true);
    } catch (error) { text('queueStatus', error.message); announce(error.message, 'error', true); }
    finally { setBusy(false); }
  });
  window.addEventListener('online', () => { connectivity(); if ($('queuePanel') && !$('queuePanel').hidden) text('queueStatus', 'Connection restored. Select Sync saved registrations to request receipts.'); });
  window.addEventListener('offline', connectivity);
  window.addEventListener('beforeunload', event => { if (busy || dirty) { event.preventDefault(); event.returnValue = ''; } });
  // Never allow a payment or new submission until the live season is verified.
  syncOptionalMember(); enforceAvailability(); updateFee(); connectivity();
  if (window.MBLLeague) window.MBLLeague.then(league=>{
    seasonSettings=league.season;seasonLoadFailed=false;updateFee();enforceAvailability();
    if(!registrationOpen()) announce(`Registration for ${seasonSettings.name} is ${seasonSettings.status}. You can still view the form, but submissions are unavailable.`, '');
    if(league.stats.available===0 && registrationOpen()) announce('All confirmed slots are filled. A new submission may be waitlisted and is not a guaranteed team place.');
  }).catch(()=>{
    seasonLoadFailed=true;seasonSettings=null;updateFee();enforceAvailability();announce('Tournament fees could not be verified. Do not make payment. Registration is temporarily unavailable.', 'error');
  });
  else {seasonLoadFailed=true;enforceAvailability();announce('Season configuration is unavailable. Reload the website to check registration status.', 'error', true);} 
  refreshQueue().catch(() => {
    offlineReady = false;
    if ($('saveOffline')) $('saveOffline').disabled = true;
    text('offlineStatus', 'This browser cannot access offline storage. Keep the form open and submit when connected, or use a trusted browser that permits local storage.');
  });
})();
