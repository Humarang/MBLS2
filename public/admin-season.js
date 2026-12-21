/* Private organiser-only season, finance, archive, and match manager. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  // Inform already-open public tabs on this origin after an acknowledged Google Sheets save.
  // No private settings are published in browser storage: only a timestamp marker.
  const PUBLIC_UPDATE_KEY='mbl-public-update-v4';
  function notifyPublicPages() {
    try { window.localStorage.setItem(PUBLIC_UPDATE_KEY,String(Date.now())+':'+Math.random()); }
    catch (_) { /* The website still updates when public pages are opened/refreshed. */ }
  }
  if(!$('seasonForm'))return;
  const element=(tag,value,cls)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=String(value);if(cls)e.className=cls;return e;};
  const fields={seasonId:'seasonId',name:'seasonName',status:'seasonStatus',date:'seasonDate',startTime:'startTime',endTime:'endTime',venueName:'venueName',venueAddress:'venueAddress',maxTeams:'maxTeams',feePerPlayer:'feePerPlayer',coachFee:'coachFee',minAge:'minAge',prize:'seasonPrize',registrationDeadline:'registrationDeadline',paymentBank:'paymentBank',paymentAccount:'paymentAccount',paymentAccountName:'paymentAccountName',paymentCode:'paymentCode',paymentInstructions:'paymentInstructionsAdmin',highlightVideo:'highlightVideo',highlightNotes:'highlightNotes',highlightPhotos:'highlightPhotos',champion:'seasonChampion',runnerUp:'seasonRunnerUp',formatNotes:'seasonFormatNotes',rulesNotes:'seasonRulesNotes'};
  const matchFields={seasonId:'resultSeason',stage:'resultStage',round:'resultRound',matchLabel:'resultLabel',teamA:'resultTeamA',teamB:'resultTeamB',scoreA:'resultScoreA',scoreB:'resultScoreB',winner:'resultWinner',status:'resultStatus',scheduledAt:'resultSchedule'};
  let seasons=[],active='1',current='',results=[],editingResult='',unsaved=false,loading=false;
  const prizeHelper=$('prizeAmount');
  const prizeText=$('seasonPrize');
  const prizeNum=value=>{
    const match=String(value||'').trim().match(/^NZ\$\s*([\d,]+)(?:\.00)?$/i);
    if(!match)return '';
    const amount=Number(match[1].replace(/,/g,''));
    return Number.isSafeInteger(amount)&&amount>=0&&amount<=10000000?String(amount):'';
  };
  const nzPrize=value=>`NZ$${Number(value).toLocaleString('en-NZ')}`;
  function previewSeason(){
    const venue=$('venueName').value.trim(),address=$('venueAddress').value.trim(),prize=prizeText.value.trim();
    $('previewVenue').textContent=venue||'Venue to be announced';
    $('previewAddress').textContent=address||'Location not yet confirmed';
    $('previewPrize').textContent=prize||'Prize to be announced';
    if($('teamFeeAdminPreview'))$('teamFeeAdminPreview').textContent=`Team total: NZ$${(5*Number($('feePerPlayer').value||0)).toLocaleString('en-NZ')} (5 starters). One substitute OR coach is free.`;
    const map=$('previewVenueMap');
    if(venue||address){map.hidden=false;map.href=`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([venue,address].filter(Boolean).join(', '))}`;}
    else {map.hidden=true;map.removeAttribute('href');}
  }
  prizeHelper.addEventListener('input',()=>{
    if(prizeHelper.value.trim()!=='')prizeText.value=nzPrize(prizeHelper.value);
    else if(prizeNum(prizeText.value)!=='')prizeText.value='';
    previewSeason();
  });
  prizeText.addEventListener('input',()=>{prizeHelper.value=prizeNum(prizeText.value);previewSeason();});
  const msg=(id,value,err=false)=>{const e=$(id);if(e){e.textContent=value;e.className=err?'error':value?'success':'';}};
  async function api(path,body) {
    const options={cache:'no-store',credentials:'same-origin'};
    if(body!==undefined){options.method='POST';options.headers={'Content-Type':'application/json','X-MBL-Admin':'1'};options.body=JSON.stringify(body);}
    const response=await fetch(path,options);let data;
    try {data=await response.json();}catch {throw Error('Server returned a non-JSON response. Check deployment and retry.');}
    if(!response.ok)throw Error(data.error||'Request unsuccessful.');return data;
  }
  const values=()=>{
    const d=Object.fromEntries(Object.entries(fields).map(([k,id])=>[k,$(id)?.value.trim()||'']));
    if(Number(d.seasonId)>=2)d.coachFee='0';
    return d;
  };
  function syncModernFees() {
    const modern=Number($('seasonId')?.value||0)>=2;
    if ($('coachFee')) {if(modern)$('coachFee').value='0';$('coachFee').disabled=modern;}
    if ($('freeMemberAdminNote'))$('freeMemberAdminNote').hidden=!modern;
  }
  function putSeason(s){
    Object.entries(fields).forEach(([k,id])=>{if($(id))$(id).value=String(s[k]??'');});
    current=String(s.seasonId);
    syncModernFees();
    prizeHelper.value=prizeNum(s.prize);
    previewSeason();
    $('seasonId').readOnly=seasons.some(x=>String(x.seasonId)===current);
    $('manageSeasonSelect').value=seasons.some(x=>String(x.seasonId)===current)?current:'';
    unsaved=false;
    msg('seasonFeedback','');
    $('activateSeason').disabled=!seasons.some(x=>String(x.seasonId)===current);
  }
  function renderSelectors() {
    const select=$('manageSeasonSelect');select.replaceChildren();
    seasons.forEach(s=>{const o=element('option',`${s.name} · ${s.status}${String(s.seasonId)===active?' · ACTIVE':''}`);o.value=String(s.seasonId);select.append(o);});
    const matchSelect=$('resultSeason');const last=matchSelect.value;matchSelect.replaceChildren();
    seasons.forEach(s=>{const o=element('option',s.name);o.value=String(s.seasonId);matchSelect.append(o);});
    matchSelect.value=seasons.some(s=>String(s.seasonId)===last)?last:active;
    const activeObject=seasons.find(s=>String(s.seasonId)===active);
    if($('adminActiveSeason'))$('adminActiveSeason').textContent=activeObject?`${activeObject.name} (${activeObject.status})`:`Season ${active}`;
  }
  async function loadSeasons(prefer='') {
    if(loading)return;
    loading=true;
    try {
      const d=await api('/api/admin/seasons');
      if(!Array.isArray(d.seasons))throw Error('Invalid seasons response.');
      seasons=d.seasons;active=String(d.activeSeasonId);
      renderSelectors();
      const use=seasons.find(s=>String(s.seasonId)===String(prefer||current))||seasons.find(s=>String(s.seasonId)===active)||seasons[0];
      if(use)putSeason(use);
      await loadResults();
    }catch(e){msg('seasonFeedback',e.message,true);}
    finally{loading=false;}
  }
  function newSeason() {
    const source=seasons.at(-1)||{};
    const id=Math.max(0,...seasons.map(s=>Number(s.seasonId)||0))+1;
    const blank={...source,seasonId:String(id),name:`Season ${id}`,status:'upcoming',date:'',venueName:'',venueAddress:'',prize:'',registrationDeadline:'',highlightVideo:'',highlightNotes:'',highlightPhotos:'',champion:'',runnerUp:'',formatNotes:'',rulesNotes:'',paymentBank:'',paymentAccount:'',paymentAccountName:'',paymentCode:'',paymentInstructions:'Contact the organisers for official payment instructions.',startTime:source.startTime||'09:00',endTime:source.endTime||'18:00',maxTeams:'16',feePerPlayer:source.feePerPlayer||'30',coachFee:'0',minAge:source.minAge||'14'};
    putSeason(blank);$('seasonId').readOnly=false;unsaved=true;
    msg('seasonFeedback',`New ${blank.name}: the previous season's venue and prize were cleared to avoid publishing outdated details. Enter the confirmed location and prize, save settings, then activate when ready.`);
    $('seasonName').focus();
  }
  $('seasonId').addEventListener('input',syncModernFees);
  $('seasonForm').addEventListener('input',()=>{unsaved=true;syncModernFees();previewSeason();msg('seasonFeedback','You have unsaved changes.');});
  $('manageSeasonSelect').addEventListener('change',e=>{
    if(unsaved&&!confirm('Discard unsaved season changes?')){e.target.value=current;return;}
    const record=seasons.find(s=>String(s.seasonId)===e.target.value);if(record)putSeason(record);
  });
  $('newSeason').addEventListener('click',()=>{if(unsaved&&!confirm('Discard unsaved season changes?'))return;newSeason();});
  $('seasonForm').addEventListener('submit',async e=>{
    e.preventDefault();
    const button=$('saveSeason'),d=values();
    if(d.status==='open'&&!d.venueName){msg('seasonFeedback','Enter the confirmed venue before opening registration.',true);$('venueName').focus();return;}
    if(d.status==='open'&&!d.paymentInstructions&&!d.paymentAccount&&!confirm('This season has no payment details. Open registration anyway?'))return;
    button.disabled=true;msg('seasonFeedback','Saving season settings…');
    try {
      const result=await api('/api/admin/seasons',d);
      if(String(result.season?.seasonId)!==String(d.seasonId))throw Error('Season update could not be verified.');
      unsaved=false;await loadSeasons(d.seasonId);
      msg('seasonFeedback',`${d.name} settings saved. ${d.status==='open'?'Registration is open only if this season is active.':'Registration remains closed unless status is Open.'}`);
      notifyPublicPages();window.dispatchEvent(new Event('mbl:seasons-updated'));
    }catch(err){msg('seasonFeedback',err.message,true);}finally{button.disabled=false;}
  });
  $('activateSeason').addEventListener('click',async()=>{
    if(unsaved){msg('seasonFeedback','Save your changes before activating this season.',true);return;}
    const s=seasons.find(x=>String(x.seasonId)===current);if(!s)return;
    if(!confirm(`Make ${s.name} the public featured season? Its registration status is ${s.status}. Existing seasons and registrations stay saved.`))return;
    $('activateSeason').disabled=true;
    try{const data=await api('/api/admin/seasons/activate',{seasonId:current});if(String(data.activeSeasonId)!==current)throw Error('Activation not verified.');active=current;await loadSeasons(current);msg('seasonFeedback',`${s.name} is now the active MBL tournament. The homepage will show its information.`);notifyPublicPages();window.dispatchEvent(new Event('mbl:seasons-updated'));}
    catch(e){msg('seasonFeedback',e.message,true);}finally{$('activateSeason').disabled=false;}
  });
  function matchValues() {const d=Object.fromEntries(Object.entries(matchFields).map(([k,id])=>[k,$(id)?.value.trim()||'']));d.resultId=editingResult||`m-${crypto.randomUUID()}`;return d;}
  function winnerOptions(selected=''){
    const target=$('resultWinner');const teams=[$('resultTeamA').value.trim(),$('resultTeamB').value.trim()].filter(Boolean);
    target.replaceChildren(element('option','Not decided'));target.firstElementChild.value='';
    teams.forEach(name=>{const o=element('option',name);o.value=name;target.append(o);});
    target.value=teams.includes(selected)?selected:'';
  }
  $('resultTeamA').addEventListener('input',()=>winnerOptions($('resultWinner').value));
  $('resultTeamB').addEventListener('input',()=>winnerOptions($('resultWinner').value));
  function clearMatch(){editingResult='';$('resultForm').reset();$('resultSeason').value=current;$('resultStage').value='Group Stage';$('resultStatus').value='Scheduled';winnerOptions();msg('resultFeedback','New match form ready.');}
  $('clearResult').addEventListener('click',clearMatch);
  $('resultSeason').addEventListener('change',renderResults);
  function renderResults(){
    const container=$('adminResults');container.replaceChildren();
    const season=$('resultSeason').value;
    const list=results.filter(r=>String(r.seasonId)===season);
    if(!list.length){container.append(element('p','No matches saved for this season yet. Add a group stage or playoff match above.','mbl-muted'));return;}
    list.forEach(record=>{
      const wrapper=element('article',undefined,'mbl-admin-match');
      const info=element('div');info.append(element('span',`${record.stage} · ${record.round||'Round'} · ${record.status}`),element('strong',`${record.teamA||'TBA'} ${record.scoreA||'–'} : ${record.scoreB||'–'} ${record.teamB||'TBA'}`),element('span',record.matchLabel||''));
      const actions=element('div',undefined,'mbl-control-actions');
      const edit=element('button','Edit','btn secondary');edit.type='button';
      edit.addEventListener('click',()=>{editingResult=record.resultId;Object.entries(matchFields).forEach(([k,id])=>{$(id).value=String(record[k]??'');});winnerOptions(record.winner);msg('resultFeedback',`Editing: ${record.matchLabel||record.resultId}`);$('resultForm').scrollIntoView({behavior:'smooth',block:'start'});});
      const del=element('button','Delete','btn secondary');del.type='button';del.addEventListener('click',async()=>{
        if(!confirm(`Delete match ${record.matchLabel||record.resultId}? This removes the public result.`))return;
        del.disabled=true;
        try{await api('/api/admin/results/delete',{resultId:record.resultId,seasonId:record.seasonId});await loadResults();notifyPublicPages();msg('resultFeedback','Match deleted.');}
        catch(e){msg('resultFeedback',e.message,true);}finally{del.disabled=false;}
      });
      actions.append(edit,del);wrapper.append(info,actions);container.append(wrapper);
    });
  }
  async function loadResults() {try{const data=await api('/api/admin/results');results=data.results||[];renderResults();}catch(e){msg('resultFeedback',e.message,true);}}
  $('resultForm').addEventListener('submit',async e=>{
    e.preventDefault();const button=$('saveResult');const d=matchValues();button.disabled=true;
    try{
      if(d.winner&&![d.teamA,d.teamB].includes(d.winner))throw Error('Winner must match Team A or Team B.');
      const response=await api('/api/admin/results',d);
      if(response.result?.resultId!==d.resultId)throw Error('Match result could not be verified.');
      clearMatch();await loadResults();notifyPublicPages();msg('resultFeedback',`Match saved for Season ${d.seasonId}. Public brackets will show the updated result.`);
    }catch(error){msg('resultFeedback',error.message,true);}finally{button.disabled=false;}
  });
  loadSeasons();
})();
