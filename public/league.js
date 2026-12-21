/* Public multi-season view. Keeps the original MBL artwork, fonts and page structure. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  // A confirmed Admin Save/Activate notifies other already-open tabs in the same browser.
  // Other visitors see current Google Sheets data on their next page load.
  const PUBLIC_UPDATE_KEY='mbl-public-update-v4';
  let refreshStarted=false,refreshWhenVisible=false,registrationDirty=false;
  if(document.body && document.body.classList.contains('page-registration')) {
    const markDirty=event=>{if(event.target.closest('#registrationForm'))registrationDirty=true;};
    document.addEventListener('input',markDirty,true);
    document.addEventListener('change',markDirty,true);
  }
  function refreshFromAdminSave() {
    if(refreshStarted)return;
    if(document.visibilityState==='hidden') {refreshWhenVisible=true;return;}
    // Do not discard a player's partially completed registration form.
    if(registrationDirty) {
      const banner=document.getElementById('regOpenMessage');
      if(banner)banner.textContent='Tournament settings changed. Please reload this page before submitting. Copy any unsaved form answers first.';
      return;
    }
    refreshStarted=true;
    window.location.reload();
  }
  window.addEventListener('storage',event=>{
    if(event.key===PUBLIC_UPDATE_KEY&&event.newValue)refreshFromAdminSave();
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='visible'&&refreshWhenVisible){refreshWhenVisible=false;refreshFromAdminSave();}
  });
  const txt = (id, content) => { if ($(id)) $(id).textContent = String(content); };
  const node = (tag, content, className) => { const n = document.createElement(tag); if (content !== undefined) n.textContent = String(content); if (className) n.className = className; return n; };
  const nz = amount => `NZ$${(Number(amount) || 0).toLocaleString('en-NZ')}`;
  const modern = season => Number(season.seasonId)>=2;
  const teamFee = season => nz(Number(season.feePerPlayer)*5);
  const placeLabel = season => {
    const parts=String(season.venueAddress||'').split(',').map(x=>x.trim()).filter(Boolean);
    return parts.length>=2?parts.slice(-2).join(', '):parts[0]||season.venueName||'Location to be announced';
  };
  const mapLink=season=>[season.venueName,season.venueAddress].filter(Boolean).join(', ');
  const mapsUrl=season=>`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapLink(season))}`;
  const formatDate = iso => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return 'Date to be confirmed';
    const d = new Date(`${iso}T12:00:00+13:00`);
    return Number.isNaN(d.getTime()) ? 'Date to be confirmed' : new Intl.DateTimeFormat('en-NZ', {timeZone: 'Pacific/Auckland', day: 'numeric', month: 'long', year: 'numeric'}).format(d);
  };
  // The API sends a short, season-scoped image key. The only static choices
  // are the two originals. Never load a URL supplied by the editor.
  const posterCard=$('open-poster'),posterLibrary=document.querySelector('.poster-library');
  function paintPoster(s){
    if(!posterCard)return;
    const sid=String(s?.seasonId||''),name=s?.name||('Season '+sid);
    const original=s?.posterLive==='original';
    const archived=original&&sid==='1';
    const asset=original?(archived&&posterLibrary?'assets/mbl-season-1-poster.jpg':sid==='2'?'assets/mbl-season-2-poster.png':''):
      /^[1-9]\d{0,3}$/.test(sid)&&/^[0-9a-f-]{36}$/.test(s?.posterLive||'')?'/api/gallery/'+sid+'/'+s.posterLive:'';
    const panel=posterCard.closest('.season-poster')||posterCard;
    const layout=panel.parentElement,dialog=$('posterDialog');
    const image=posterCard.querySelector('img'),large=dialog.querySelector('img');
    const downloads=document.querySelectorAll('.dl-poster');
    if(dialog.open)dialog.close();
    const downloadType=original&&sid==='2'?'png':'jpg';
    const caption=name+' event poster';
    function visible(show){
      panel.hidden=!show;layout.classList.toggle('no-poster',!show);
      downloads.forEach(a=>a.hidden=!show);
    }
    visible(!!asset);
    if(!asset){
      posterCard.removeAttribute('href');image.removeAttribute('src');large.removeAttribute('src');
      downloads.forEach(a=>a.removeAttribute('href'));return;
    }
    const label=posterCard.querySelector('small');if(label)label.textContent=name.toUpperCase();
    posterCard.setAttribute('aria-label','View full '+caption);
    posterCard.href=asset;dialog.setAttribute('aria-label',caption);
    downloads.forEach(a=>{
      a.href=asset;a.download='MBL-Season-'+sid+'-Poster.'+downloadType;
      a.textContent='Download poster ('+downloadType.toUpperCase()+')';
    });
    image.onerror=()=>{
      visible(false);
      if(posterLibrary)posterLibrary.querySelector('.lede').textContent='Poster unavailable. Refresh the page to try again.';
    };
    for(const img of [image,large]){
      img.alt='MBL · '+caption+(archived?' · Archived artwork with an outdated venue':'');
      img.removeAttribute('width');img.removeAttribute('height');
      img.src=asset;
    }
  }
  window.MBLPaintPoster=paintPoster;
  function updateGeneric(league) {
    const s=league.season;
    const set=(selector,value)=>{const target=document.querySelector(selector);if(target)target.textContent=value;};
    const venue=[s.venueName,s.venueAddress].filter(Boolean).join(' · ');
    const day=formatDate(s.date);
    txt('matchDate',day);
    const time=s.startTime && s.endTime ? s.startTime+' – '+s.endTime+' NZ' : 'Time to be announced';
    set('.hero-kicker-season',s.name);
    set('.hero-copy',s.maxTeams+' teams. One champion.');
    set('.hero-subtitle',/\bauckland\b/i.test(s.venueAddress||'')?'Auckland, New Zealand':s.venueAddress?placeLabel(s):'Auckland, New Zealand');
    set('.overview-copy h2',s.name+' overview.');
    set('.overview-copy .lede',day+' · '+(venue||'Venue to be announced'));
    set('.overview-copy .lede + p', modern(s)
      ? 'Entry is '+teamFee(s)+' for five starters. You can add one substitute or one coach at no extra cost. Check the tournament format before registering.'
      : 'The entry fee is '+nz(s.feePerPlayer)+' per player. View the match schedule and results in the season archive.');
    set('.footer-contact > span', [s.name,s.date?day:'',s.venueName].filter(Boolean).join(' · '));
    set('.entry-card > .eyebrow','MBL · '+s.name);
    set('.page-event .page-intro .lede',s.name+' in Auckland. Check the date, location and entry fee before match day.');
    set('.page-requirements .page-intro .lede',s.maxTeams+' teams · '+(s.minAge>0?'Players aged '+s.minAge+'+':'All ages')+' · Five starters per team');
    set('.page-format .page-intro .lede',s.name+' has room for '+s.maxTeams+' teams. Follow the published draw for match times and opponents.');
    if(!document.querySelector('.page-gallery,.page-sponsors,.page-tournaments,.page-privacy'))set('.page-intro .eyebrow','MBL · '+s.name);
    if(posterCard&&!posterLibrary)paintPoster(s);
    const calendar=document.querySelector('a.event-calendar');
    if(calendar)calendar.hidden=!(s.seasonId==='1' && s.date==='2026-12-12');
    const ageLabel=s.minAge>0?'Players aged '+s.minAge+'+':'All ages';
    txt('reqSeason',s.name+' · Before you register');
    txt('reqShortAge',ageLabel);
    if(modern(s))txt('reqShortFee',teamFee(s)+' per team');
    if ($('ready-list')) {
      txt('reqAge',s.minAge>0?'Every player, including a substitute, must be at least '+s.minAge+' years old.':'There is no minimum player age for this season.');
      txt('reqFeeTitle',s.name+' · Team entry fee');
      txt('requirementsFee',modern(s)?teamFee(s):nz(s.feePerPlayer)+' per player');
      txt('reqMath',modern(s)?'5 starters × '+nz(s.feePerPlayer)+' each. One substitute or coach is free.':'Check the season details with the organisers.');
      const rules=String(s.rulesNotes||'').trim();
      if(rules){
        txt('reqRulesTitle',s.name+' · Organiser notes');
        txt('reqRules',rules);
        $('reqExtra').hidden=false;
      }
      const open=s.status==='open';
      const full=league.stats?.available===0;
      const paymentReady=Boolean(s.paymentBank&&s.paymentAccount&&s.feePerPlayer>0);
      txt('reqState',!open?'Registration is '+(s.status==='upcoming'?'coming soon':'closed')+'. Please wait before paying.':
        full?'All places are taken. Contact the organisers about the waitlist before paying.':
        !paymentReady?'Contact the organisers before making a payment.':'Confirm the transfer details in Step 3 before paying.');
      txt('reqAction',open&&!full?'Start registration':'View registration');
    }
    const rosterQuestion=document.querySelector('.faq-item p');
    if(rosterQuestion)rosterQuestion.textContent='List five starters, including your captain. '+(modern(s)?'You can add one substitute or one coach at no extra cost. ':'')+'Players must be at least '+s.minAge+' years old.';
    const facts=document.querySelectorAll('.event-facts > div');
    if (facts.length===4) {
      facts[0].querySelector('strong').textContent=formatDate(s.date);
      facts[0].querySelector('strong + span').textContent=s.date?time:'Check event details';
      facts[1].querySelector('strong').textContent=s.venueName || 'Venue to be announced';
      facts[1].querySelector('strong + span').textContent=s.venueAddress || 'Location to be announced';
      facts[2].querySelector('strong').textContent=s.prize || 'To be announced';
      facts[3].querySelector('strong').textContent=`${s.maxTeams} teams`;
      facts[3].querySelector('strong + span').textContent=`Players aged ${s.minAge}+`;
    }
    if (document.body.classList.contains('page-format')) {
      const legacy=document.querySelector('main > section.section');
      if(legacy)legacy.hidden=modern(s);
      if(modern(s)){
        const content=node('section',undefined,'section mbl-dynamic-format');
        const inner=node('div',undefined,'container checklist-layout');
        const intro=node('div');
        intro.append(node('p','OFFICIAL FORMAT','eyebrow'),node('h2',s.maxTeams+' teams. One champion.'));
        const notes=node('div');
        notes.append(node('p',s.formatNotes||'The organisers will publish the group draw and match rules here. Check Teams & Results for confirmed teams and the latest fixtures.','mbl-season-text'));
        const link=node('a','Teams, brackets & results','btn secondary');link.href='tournaments.html?season='+encodeURIComponent(s.seasonId);
        notes.append(link);inner.append(intro,notes);content.append(inner);
        document.querySelector('main > section.page-intro').after(content);
      }
    }
    const banner=document.querySelector('.prize-banner strong');if(banner) banner.textContent=s.prize||'Prize TBA';
    const details=document.querySelectorAll('.event-detail-grid .info-card');
    if(details.length>=2) {
      const when=details[0].querySelector('h2');if(when)when.textContent=formatDate(s.date);
      const whenCopy=details[0].querySelector('p:not(.eyebrow)');if(whenCopy)whenCopy.textContent=`${s.startTime} – ${s.endTime} · NZ time`;
      const where=details[1].querySelector('h2');if(where)where.textContent=s.venueName||'Venue TBA';
      const whereCopy=details[1].querySelector('p:not(.eyebrow)');if(whereCopy)whereCopy.textContent=s.venueAddress||'Location to be announced';
      const map=details[1].querySelector('a.text-link');
      if(map){map.hidden=!mapLink(s);if(mapLink(s))map.href=mapsUrl(s);else map.removeAttribute('href');}
    }
    const extras=document.querySelectorAll('.event-extras > div');
    if(extras.length===3) {
      extras[0].querySelector('strong').textContent=nz(s.feePerPlayer);
      extras[1].querySelector('strong').textContent=`${s.maxTeams} teams`;
      extras[2].querySelector('strong').textContent=`${s.minAge}+`;
    }
    const faq=document.querySelectorAll('.faq-item');
    if(faq.length>=3) {
      const p=faq[1].querySelector('p');if(p)p.textContent=modern(s)?`Registration is ${nz(s.feePerPlayer)} per starter. Five starters cost ${teamFee(s)}. One substitute or coach is free. Confirm the payment details before transferring.`:`Registration is ${nz(s.feePerPlayer)} per player. Five main players cost ${teamFee(s)}${s.coachFee>0?`, plus a ${nz(s.coachFee)} coach fee if applicable`:''}. Confirm payment instructions before transferring.`;
      const places=faq[2].querySelector('p');if(places)places.textContent=`Submitting a form does not reserve a place in the ${s.maxTeams}-team tournament. Your entry and payment proof are reviewed. A separate email confirms approval.`;
    }
    // Every public venue and event date comes from the current season, never a historical hardcoded address.
    document.querySelectorAll('.entry-details > div').forEach(row=>{
      const heading=row.querySelector('dt')?.textContent.trim().toLowerCase() || '';
      const detail=row.querySelector('dd'); if(!detail)return;
      if(heading.includes('match day'))detail.textContent=formatDate(s.date);
      if(heading.includes('location'))detail.textContent=[s.venueName,s.venueAddress].filter(Boolean).join(' · ')||'Venue to be announced';
    });
    const contactDetails=document.querySelectorAll('.contact-details > div');
    contactDetails.forEach(row=>{
      const label=row.querySelector('dt')?.textContent.trim().toLowerCase()||'';
      const detail=row.querySelector('dd');if(!detail)return;
      if(label==='match day')detail.textContent=`${formatDate(s.date)} · ${s.startTime}–${s.endTime} NZ time`;
      if(label==='venue')detail.textContent=[s.venueName,s.venueAddress].filter(Boolean).join(' · ')||'Venue to be announced';
    });
    const sidebarPerPlayer=document.querySelector('.entry-fee small');
    if(sidebarPerPlayer) sidebarPerPlayer.textContent=modern(s)?`${nz(s.feePerPlayer)} per starter · one free substitute or coach`:`${nz(s.feePerPlayer)} per player${Number(s.coachFee)>0?` · Optional coach ${nz(s.coachFee)}`:''}`;
    const regNotice=document.querySelector('.page-registration .reg-panel .notice p');
    if(regNotice)regNotice.replaceChildren();
    if(regNotice)regNotice.append(node('strong','A submission is not a confirmed place.'),document.createTextNode(` After submitting, check your receipt for the email status. Team entries and payment proof are reviewed by organisers. A separate email confirms approval of one of the ${s.maxTeams} team places.`));
    document.querySelectorAll('.footer-bottom small').forEach(el=>el.textContent=`© ${new Date().getFullYear()} MBL Organising Committee`);
  }
  function renderHome(league) {
    if (!$('leagueHub')) return;
    const s=league.season, stats=league.stats;
    txt('hubSeason',s.name);txt('publicConfirmed',stats.confirmed);txt('publicAvailable',stats.available);txt('publicCapacity',s.maxTeams);
    txt('publicRegistrationState',s.status==='open'?(stats.available?'Open':'Waitlist'):s.status==='upcoming'?'Coming soon':s.status==='completed'?'Completed':'Closed');
    txt('publicFee',modern(s)?`${teamFee(s)} per team (5 starters)`:`${nz(s.feePerPlayer)} per player`);
    const target=$('publicTeams');
    if (target) {
      target.replaceChildren();
      if (!league.confirmedTeams.length) target.append(node('p','Confirmed teams will appear here once organisers approve entries.','mbl-muted'));
      else league.confirmedTeams.forEach((team,i)=>{const item=node('div',undefined,'mbl-team-pill');item.append(node('span',String(i+1).padStart(2,'0')),node('strong',team.teamName));target.append(item);});
    }
    txt('publicMatches',league.results.length?`${league.results.length} official matches listed. See groups, upper bracket, lower bracket and Grand Finals as results become available.`:'Official match details will appear when the organisers publish them.');
    const archive=$('homeSeasonHistory');
    if(archive){archive.replaceChildren();league.seasons.filter(item=>String(item.seasonId)!=='1'&&String(item.seasonId)!==String(s.seasonId)&&['completed','closed'].includes(item.status)).slice(0,4).forEach(season=>{const card=node('a',undefined,'mbl-season-card');card.href=`tournaments.html?season=${encodeURIComponent(season.seasonId)}`;card.append(node('small',`MBL · ${season.status.toUpperCase()}`),node('strong',season.name),node('span',season.date?formatDate(season.date):'Date to be announced'));if(season.champion)card.append(node('em',`Champion: ${season.champion}`));archive.append(card);});}
  }
  function renderRegistration(league) {
    const s=league.season;
    if (!$('seasonRegistrationBanner')) return;
    txt('regSeasonLabel',`MBL ${s.name} · ${s.status==='open'?'REGISTRATION OPEN':s.status.toUpperCase()}`);
    txt('regOpenMessage',s.status==='open'?modern(s)?`Registration is ${teamFee(s)} for five starters. One substitute or coach is free. Submissions are reviewed before approval.`:`Registration is ${nz(s.feePerPlayer)} per player. Submissions are reviewed before team places are approved.`:`Registrations are ${s.status}. The organisers will announce when the next tournament opens.`);
    if(s.status==='open' && league.stats.available===0){
      txt('regSeasonLabel',s.name+' · Waitlist only');
      txt('regOpenMessage','All confirmed slots are filled. Check with the organisers before paying.');
    }
    txt('regSlotsConfirmed',`${league.stats.confirmed} / ${s.maxTeams}`);
    txt('regSlotsOpen',`${league.stats.available}`);
    txt('regVenueName',s.venueName||'Venue to be announced');
    txt('regVenueAddress',s.venueAddress||'Location not yet confirmed');
    txt('regPrize',s.prize||'Prize to be announced');
    const venueMap=$('regVenueMap');
    if(venueMap){venueMap.hidden=!mapLink(s);if(mapLink(s))venueMap.href=mapsUrl(s);else venueMap.removeAttribute('href');}
    txt('paymentInstructions',s.status==='open'?(s.paymentInstructions||'Contact mbl@bagsiclaw.co.nz for verified payment instructions before paying.'):'Payment instructions become available when registration opens.');
    const bank=$('paymentBankDetails');
    if (bank) { bank.hidden=!(s.status==='open'&&(s.paymentBank||s.paymentAccount)); txt('paymentBankName',s.paymentBank||'Ask organiser'); txt('paymentBankAccount',s.paymentAccount||'Ask organiser'); }
    // User-uploaded Westpac card is now season-controlled: never show static bank details.
    const bankCard=$('paymentBankDetails');
    if(bankCard){
      const ready=s.status==='open' && Boolean(s.paymentBank&&s.paymentAccount);
      bankCard.hidden=!ready;
      const update=(id,val)=>{if($(id))$(id).textContent=val||'—';};
      update('bankAccountNumber',ready?s.paymentAccount:'');
      update('bankAccountName',ready?s.paymentAccountName:'');
      update('bankPaymentCode',ready?s.paymentCode:'');
      const bankTitle=bankCard.querySelector('.bank-transfer-bank');
      if(bankTitle)bankTitle.textContent=ready?s.paymentBank:'BANK TO BE CONFIRMED';
      const icon=bankCard.querySelector('.bank-transfer-icon');if(icon)icon.textContent='MBL';
      bankCard.querySelectorAll('.bank-detail-row').forEach(row=>{
        const v=row.querySelector('.bank-value');
        row.hidden=!(v&&v.textContent&&v.textContent!=='—');
      });
      bankCard.querySelectorAll('button[data-bank-copy]').forEach(button=>{
        const item=$(button.dataset.bankCopy);button.disabled=!(ready&&item&&item.textContent&&item.textContent!=='—');
      });
      const notice=$('paymentBankVerification');
      if(notice) notice.textContent=ready?'Use your team name as the bank transfer reference. Confirm the season and fee before paying.':'Bank payment details have not been published for this season. Contact the organisers before sending payment.';
      const intro=document.querySelector('.bank-transfer-intro p:last-child');
      if(intro)intro.textContent=ready?'Use the verified bank details below, then attach a payment screenshot to your registration. The website does not collect payments directly.':'Wait until this season opens and official payment details are published before making any transfer.';
      const feePrompt=document.querySelector('.page-registration .bank-transfer-eyebrow');
      if(feePrompt)feePrompt.textContent=`OFFICIAL ${s.name.toUpperCase()} PAYMENT DETAILS`;
    }
    document.querySelectorAll('.reg-check span').forEach(el=>{if(el.textContent.includes('aged 14 or older'))el.textContent=`All participating players are aged ${s.minAge} or older.`;});
  }
  const leaguePromise = fetch('/api/league',{credentials:'same-origin',cache:'no-store'}).then(async response=>{
    const body=await response.json();
    if(!response.ok || !body || typeof body.season!=='object' || typeof body.season.seasonId!=='string')throw Error(body.error||'Cannot load active tournament');
    // Convert configurable numeric fields only for arithmetic; never trust private fields from this API.
    ['feePerPlayer','coachFee','maxTeams','minAge'].forEach(field=>{body.season[field]=Number(body.season[field]||0);});
    // Only the server confirms an entry. Hide payment information after the NZ deadline.
    const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Pacific/Auckland',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    if(body.season.status==='open' && body.season.registrationDeadline && today>body.season.registrationDeadline)body.season.status='closed';
    updateGeneric(body);renderHome(body);renderRegistration(body);
    return body;
  }).catch(error=>{
    txt('reqState','Season details are unavailable. Contact the organisers before paying.');
    txt('requirementsFee','Fee unavailable');
    txt('matchDate','Date unavailable');txt('publicFee','Please check again later.');
    txt('publicTeams','Team list temporarily unavailable.');
    txt('publicCapacity','16');
    txt('publicRegistrationState','Unavailable');txt('publicMatches','Tournament information is temporarily unavailable.');
    txt('regSeasonLabel','Tournament configuration unavailable');
    txt('regOpenMessage','Registration is temporarily unavailable. Please contact mbl@bagsiclaw.co.nz.');
    txt('paymentInstructions','Payment details cannot be verified. Do not pay until the official details are available.');
    throw error;
  });
  window.MBLLeague = leaguePromise;
  // Non-registration pages don't consume the promise. Handle rejection to avoid browser console noise.
  leaguePromise.catch(()=>{});
})();
