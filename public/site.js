(() => {
  'use strict';
  const menu = document.getElementById('menuBtn');
  const nav = document.getElementById('navLinks');
  function closeMenu(returnFocus = false) {
    if (!nav || !menu) return;
    nav.classList.remove('open'); menu.setAttribute('aria-expanded', 'false');
    if (returnFocus) menu.focus();
  }
  if (menu && nav) {
    menu.addEventListener('click', () => { const opened = nav.classList.toggle('open'); menu.setAttribute('aria-expanded', String(opened)); });
    nav.addEventListener('click', event => { if (event.target.closest('a')) closeMenu(); });
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && nav.classList.contains('open')) closeMenu(true); });
    document.addEventListener('click', event => { if (nav.classList.contains('open') && !nav.contains(event.target) && !menu.contains(event.target)) closeMenu(); });
  }
  if (document.getElementById('days')) {
    const startCountdown = league => {
      const season=league.season;
      if(!season.date){const label=document.getElementById('countLabel');if(label)label.textContent='Event date to be confirmed';return;}
      // Resolve Pacific/Auckland's seasonal UTC offset (NZST +12 / NZDT +13).
      const dateParts=String(season.date).split('-').map(Number);
      const timeParts=String(season.startTime||'09:00').split(':').map(Number);
      const offsetName=new Intl.DateTimeFormat('en-GB',{timeZone:'Pacific/Auckland',timeZoneName:'shortOffset'}).formatToParts(new Date(`${season.date}T12:00:00Z`)).find(p=>p.type==='timeZoneName')?.value||'GMT+13';
      const offsetMatch=offsetName.match(/GMT([+-]\d{1,2})(?::(\d{2}))?/);
      const offsetMinutes=offsetMatch ? (Number(offsetMatch[1])*60 + Math.sign(Number(offsetMatch[1]))*Number(offsetMatch[2]||0)) : 780;
      const eventStart=Date.UTC(dateParts[0],dateParts[1]-1,dateParts[2],timeParts[0],timeParts[1]||0)-offsetMinutes*60000;
      if(!Number.isFinite(eventStart))return;
      const tick=()=>{
        const remaining=Math.max(0,eventStart-Date.now());
        const counter=document.querySelector('.countdown');if(counter)counter.hidden=!remaining || season.status==='completed';
        const units={days:Math.floor(remaining/86400000),hours:Math.floor(remaining%86400000/3600000),minutes:Math.floor(remaining%3600000/60000),seconds:Math.floor(remaining%60000/1000)};
        Object.entries(units).forEach(([id,num])=>{const el=document.getElementById(id);if(el)el.textContent=String(num).padStart(2,'0');});
        if(!remaining && document.getElementById('countLabel'))document.getElementById('countLabel').textContent='Event day has arrived';
        return remaining;
      };
      if(tick()) {const timer=setInterval(()=>{if(!tick())clearInterval(timer);},1000);}
    };
    if (window.MBLLeague) window.MBLLeague.then(startCountdown).catch(()=>{const label=document.getElementById('countLabel');if(label)label.textContent='Official date will be announced';});
  }
  const checklist=document.getElementById('ready-list');
  if(checklist){
    const checks=[...checklist.querySelectorAll('input[type="checkbox"]')];
    const meter=checklist.querySelector('progress');
    const summary=checklist.querySelector('[role="status"]');
    const update=()=>{
      const count=checks.filter(item=>item.checked).length;
      meter.max=checks.length;
      meter.value=count;
      summary.textContent=count+' of '+checks.length+' ready';
    };
    update();
    meter.parentElement.hidden=false;
    checklist.addEventListener('change',update);
    window.addEventListener('pageshow',update);
  }
  // Only public pages register the offline worker. Admin records and payment
  // proofs are excluded from its cache by an exact allowlist in sw.js.
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      const state = document.getElementById('offlineStatus');
      if (state) state.textContent = 'Offline page access is unavailable in this browser. Keep this page open when saving an entry offline.';
    });
  }
})();
