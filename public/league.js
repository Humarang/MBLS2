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
  function legacyText(season) {
    if (!document.querySelector('.page-index,.page-event,.page-format,.page-requirements,.page-registration,.page-contact,.page-privacy')) return;
    const main = document.getElementById('main');
    if (!main || !document.createTreeWalker) return;
    const exclude = '.mbl-archive-teaser,.sponsors-grid,.mbl-hub,.mbl-team-grid,.mbl-season-cards,.mbl-reg-banner,.mbl-bank-details,.payment-instructions,.bank-transfer-card';
    const walk = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    let item;
    while ((item = walk.nextNode())) {
      if (!item.parentElement || item.parentElement.closest(exclude) || item.parentElement.closest('script,style')) continue;
      let value = item.nodeValue;
      if (!value || !value.trim()) continue;
      value = value.replace(/SEASON 1/g,season.name.toUpperCase()).replace(/Season 1/g,season.name);
      value = value.replace(/12 December 2026/g,formatDate(season.date));
      value = value.replace(/12 December(?! 2026)/g,formatDate(season.date));
      value = value.replace(/16-team/g,`${season.maxTeams}-team`).replace(/16 teams/g,`${season.maxTeams} teams`).replace(/16 team places/g,`${season.maxTeams} team places`);
      value = value.replace(/NZ\$30 per player/g,`${nz(season.feePerPlayer)} per player`);
      item.nodeValue = value;
    }
  }
  function updateGeneric(league) {
    const s = league.season;
    document.title = document.title.replace(/Season 1/g,s.name);
    legacyText(s);
    const introKicker=document.querySelector('main > .page-intro .eyebrow');
    if(introKicker)introKicker.textContent=`MBL · ${s.name.toUpperCase()}`;
    const formatIntro=document.querySelector('.page-format .page-intro .lede');
    if(formatIntro)formatIntro.textContent=`${s.name}: ${s.maxTeams} teams. ${s.formatNotes||'The format, match rules and brackets will be published by the organisers.'}`;
    const requirementsIntro=document.querySelector('.page-requirements .page-intro .lede');
    if(requirementsIntro)requirementsIntro.textContent=`${s.name} roster and eligibility: minimum player age ${s.minAge}+. ${s.rulesNotes||'Check with organisers for the official rules and requirements.'}`;
    // Adapt the user-supplied red/dark Season 1 design without replacing its artwork.
    txt('hubSeason',s.seasonId);
    const heroKicker=document.querySelector('.hero-kicker-season');
    if(heroKicker)heroKicker.textContent=s.name.toUpperCase();
    const heroSide=document.querySelector('.hero-side-label');
    if(heroSide)heroSide.textContent=`S${s.seasonId} / ${s.date ? s.date.slice(0,4):'DATE TBA'} · ${placeLabel(s).toUpperCase()}`;
    const heroDesc=document.querySelector('.hero-copy');
    if(heroDesc)heroDesc.textContent=`${s.maxTeams} teams. One title. The arena is calling.`;
    const heroOverview=document.querySelector('.overview-copy .lede');
    if(heroOverview)heroOverview.textContent=`${s.name}: ${formatDate(s.date)} · ${s.venueName||'Venue to be announced'}${s.venueAddress?' · '+s.venueAddress:''}. Follow this season's official registration, bracket and results.`;
    const overviewExtra=document.querySelector('.overview-copy .lede + p');
    if(overviewExtra)overviewExtra.textContent=`Champion prize: ${s.prize||'to be announced'}. Registration: ${nz(s.feePerPlayer)} per player. Capacity: ${s.maxTeams} teams. Each season has its own teams and results archive.`;
    const overviewHeader=document.querySelector('.overview-copy h2');
    if(overviewHeader){overviewHeader.replaceChildren(document.createTextNode(`${s.name}. `),node('em','The arena awaits.'));}
    const eventPoster=document.querySelector('.poster-label small');
    if(eventPoster)eventPoster.textContent='SEASON 1 / ARCHIVED EVENT POSTER';
    const registrationSidebarPrize=document.querySelector('.page-registration .entry-card .entry-fee small');
    if(registrationSidebarPrize)registrationSidebarPrize.textContent=`${nz(s.feePerPlayer)} per player${s.coachFee>0?' · Coach NZ$'+s.coachFee:''}`;
    // Older static pages must never show a false Season 2 venue, time or prize.
    const eventHeading=document.querySelector('.page-event .page-intro .lede');
    if(eventHeading)eventHeading.textContent=`${s.name} in Auckland. ${formatDate(s.date)} · ${s.venueName||'Venue to be announced'}. Register and follow official match information here.`;
    const oldCalendar=document.querySelector('.page-event a.event-calendar[href*="MBL-Season-1.ics"]');
    if(oldCalendar)oldCalendar.hidden=String(s.seasonId)!=='1';
    const eventPrizeSubtitle=document.querySelector('.prize-banner p:last-child');
    if(eventPrizeSubtitle)eventPrizeSubtitle.textContent=`One champion. One MBL ${s.name} title.`;
    // Navigation stays permanently MBL; the hero introduces the active season.
    document.querySelectorAll('.brand b').forEach(n => { n.textContent = 'LEAGUE'; });
    document.querySelectorAll('.site-footer .footer-contact > span').forEach(el => {el.textContent = `${formatDate(s.date)} · ${s.venueName || 'Venue to be announced'}${s.venueAddress?` · ${s.venueAddress}`:''}`;});
    const heroSubtitle=document.querySelector('.hero-subtitle');
    if(heroSubtitle)heroSubtitle.textContent=`Bagsic Law League · ${placeLabel(s)}`;
    if (s.seasonId !== '1') {
      // Old Season 1 poster artwork must never be mistaken for a Season 2 announcement.
      document.querySelectorAll('img[src*="mbl-season-1-poster"]').forEach(img => {img.src='assets/mbl-promo-landscape.jpg'; img.alt='MBL Bagsic Law League promotional artwork';});
      document.querySelectorAll('.poster-panel p').forEach(p => {p.textContent='Official MBL league artwork. Season-specific posters will be announced by the organisers.';});
      document.querySelectorAll('.sponsors-grid').forEach(grid => {const heading=grid.closest('section')?.querySelector('.section-heading h2');if (heading) heading.textContent='Thank you, Season 1 sponsors.';});
    }
    const facts=document.querySelectorAll('.event-facts > div');
    if (facts.length===4) {
      facts[0].querySelector('strong').textContent=formatDate(s.date);
      facts[0].querySelector('strong + span').textContent=`${s.startTime} – ${s.endTime} (NZ time)`;
      facts[1].querySelector('strong').textContent=s.venueName || 'Venue to be announced';
      facts[1].querySelector('strong + span').textContent=s.venueAddress || 'Location to be announced';
      facts[2].querySelector('strong').textContent=s.prize || 'To be announced';
      facts[3].querySelector('strong').textContent=`${s.maxTeams} teams`;
      facts[3].querySelector('strong + span').textContent=`Players aged ${s.minAge}+`;
    }
    const heroSeason=document.querySelector('.season-tag span');if(heroSeason)heroSeason.textContent=s.name.toUpperCase();
    const heroCorner=document.querySelector('.hero-corner');if(heroCorner)heroCorner.textContent=`${s.date ? s.date.split('-').reverse().join('.') : 'DATE TBA'} · ${placeLabel(s).toUpperCase()}`;
    // Format content from Season 1 is archived, not assumed to apply to later seasons.
    if(document.body.classList.contains('page-format')) {
      const intro=document.querySelector('.page-intro .lede');
      if(intro)intro.textContent=`${s.name} · ${s.maxTeams} team limit. Official tournament format and match schedule are published by the organisers.`;
      if(s.seasonId!=='1') {
        const hero=document.querySelector('.page-format .page-intro h1');
        if(hero)hero.replaceChildren(document.createTextNode(`${s.maxTeams} teams. `),node('em','One champion.'));
      }
      const original=document.querySelector('main > section.section');
      if(original && s.seasonId!=='1')original.hidden=true;
      const holder=document.querySelector('main > section.page-intro');
      if(holder) {
        const message=document.createElement('section');message.className='section mbl-dynamic-format';
        const inner=node('div',undefined,'container');
        inner.append(node('p',`OFFICIAL ${s.name.toUpperCase()} FORMAT`,'eyebrow'),node('h2',`Tournament format · ${s.name}`),node('p',s.formatNotes||'The format and brackets for this season will be announced once confirmed.','mbl-season-text'));
        const go=node('a','View teams, brackets & results','btn secondary');go.href=`tournaments.html?season=${encodeURIComponent(s.seasonId)}`;inner.append(go);message.append(inner);
        holder.insertAdjacentElement('afterend',message);
      }
    }
    if(document.body.classList.contains('page-requirements')) {
      const holder=document.querySelector('main > section.page-intro');
      if(holder&&s.seasonId!=='1') {
        const message=node('section',undefined,'section mbl-dynamic-format');
        const inner=node('div',undefined,'container');
        inner.append(node('p',`OFFICIAL ${s.name.toUpperCase()} REQUIREMENTS`,'eyebrow'),node('h2',`${s.name} player requirements`),node('p',s.rulesNotes||`All players must be at least ${s.minAge} years old. Confirm the tournament rules with the organisers before registering.`,'mbl-season-text'));
        const original=document.querySelector('main > section.section');
        if(original)original.hidden=true;
        const intro=holder.querySelector('.lede');if(intro)intro.textContent=`${s.name} requirements and eligibility. Verify the final published rules before paying or submitting.`;
        message.append(inner);holder.insertAdjacentElement('afterend',message);
      }
    }
    const banner=document.querySelector('.prize-banner strong');if(banner) banner.textContent=s.prize||'Prize TBA';
    const details=document.querySelectorAll('.event-detail-grid .info-card');
    if(details.length>=2) {
      const when=details[0].querySelector('h2');if(when)when.textContent=formatDate(s.date);
      const whenCopy=details[0].querySelector('p:not(.eyebrow)');if(whenCopy)whenCopy.textContent=`${s.startTime} – ${s.endTime} · NZ time`;
      const where=details[1].querySelector('h2');if(where)where.textContent=s.venueName||'Venue TBA';
      const whereCopy=details[1].querySelector('p:not(.eyebrow)');if(whereCopy)whereCopy.textContent=s.venueAddress||'Location to be announced';
      const map=details[1].querySelector('a[href*="maps"]');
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
      const p=faq[1].querySelector('p');if(p)p.textContent=`Registration is ${nz(s.feePerPlayer)} per player. Five main players cost ${nz(s.feePerPlayer*5)}${s.coachFee>0?`, plus a ${nz(s.coachFee)} coach fee if applicable`:''}. Confirm payment instructions on the registration page before making a transfer.`;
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
    if(sidebarPerPlayer) sidebarPerPlayer.textContent=`${nz(s.feePerPlayer)} per player${s.coachFee>0?` · Optional coach ${nz(s.coachFee)}`:''}`;
    const regNotice=document.querySelector('.page-registration .reg-panel .notice p');
    if(regNotice)regNotice.innerHTML=''; // overwritten safely with fixed HTML below.
    if(regNotice)regNotice.append(node('strong','A submission is not a confirmed place.'),document.createTextNode(` After submitting, check your receipt for the email status. Team entries and payment proof are reviewed by organisers. A separate email confirms approval of one of the ${s.maxTeams} team places.`));
    const feeInfo=document.querySelector('.page-registration .reg-sidebar');
    if(feeInfo)feeInfo.dataset.season=s.name;
    // Avoid misleading fixed date references on secondary information pages.
    const heading=document.querySelector('.page-registration .page-intro .eyebrow');
    if(heading)heading.textContent=`MBL · ${s.name.toUpperCase()}`;
    document.querySelectorAll('.footer-bottom small').forEach(el=>el.textContent=`© ${new Date().getFullYear()} MBL Organising Committee`);
  }
  function renderHome(league) {
    if (!$('leagueHub')) return;
    const s=league.season, stats=league.stats;
    txt('hubSeason',s.seasonId);txt('publicConfirmed',stats.confirmed);txt('publicAvailable',stats.available);txt('publicCapacity',s.maxTeams);
    txt('publicRegistrationState',s.status==='open'?'Open':s.status==='upcoming'?'Coming soon':s.status==='completed'?'Completed':'Closed');
    txt('publicFee',`${nz(s.feePerPlayer)} per player`);
    const target=$('publicTeams');
    if (target) {
      target.replaceChildren();
      if (!league.confirmedTeams.length) target.append(node('p','Confirmed teams will appear here once organisers approve entries.','mbl-muted'));
      else league.confirmedTeams.forEach((team,i)=>{const item=node('div',undefined,'mbl-team-pill');item.append(node('span',String(i+1).padStart(2,'0')),node('strong',team.teamName));target.append(item);});
    }
    txt('publicMatches',league.results.length?`${league.results.length} official matches listed. See groups, upper bracket, lower bracket and Grand Finals as results become available.`:'Official match details will appear when the organisers publish them.');
    const archive=$('homeSeasonHistory');
    if(archive){archive.replaceChildren();league.seasons.slice(0,4).forEach(season=>{const card=node('a',undefined,'mbl-season-card');card.href=`tournaments.html?season=${encodeURIComponent(season.seasonId)}`;card.append(node('small',`MBL · ${season.status.toUpperCase()}`),node('strong',season.name),node('span',season.date?formatDate(season.date):'Date to be announced'));if(season.champion)card.append(node('em',`Champion: ${season.champion}`));archive.append(card);});}
  }
  function renderRegistration(league) {
    const s=league.season;
    if (!$('seasonRegistrationBanner')) return;
    txt('regSeasonLabel',`MBL ${s.name} · ${s.status==='open'?'REGISTRATION OPEN':s.status.toUpperCase()}`);
    txt('regOpenMessage',s.status==='open'?`Registration is ${nz(s.feePerPlayer)} per player. Submissions are reviewed before team places are approved.`:`Registrations are ${s.status}. The organisers will announce when the next tournament opens.`);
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
    updateGeneric(body);renderHome(body);renderRegistration(body);
    return body;
  }).catch(error=>{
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
