/* Read-only public team directory, brackets and permanent historical season archive. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const make=(tag,value,cls)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=String(value);if(cls)e.className=cls;return e;};
  const text=(id,value)=>{if($(id))$(id).textContent=String(value);};
  const nzDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')?new Intl.DateTimeFormat('en-NZ',{timeZone:'Pacific/Auckland',dateStyle:'long'}).format(new Date(value+'T12:00:00+13:00')):'To be announced';
  let allSeasons=[], selected='';
  function matchesForStage(results,stage) {
    const byRound=new Map();
    results.filter(r=>r.stage===stage).forEach(r=>{const key=r.round||'Matches';if(!byRound.has(key))byRound.set(key,[]);byRound.get(key).push(r);});
    if(!byRound.size)return null;
    const section=make('section',undefined,'mbl-bracket-stage');
    section.append(make('h3',stage));
    const board=make('div',undefined,'mbl-bracket-rounds');
    for(const [round,matches] of byRound) {
      const col=make('div',undefined,'mbl-bracket-round');
      col.append(make('h4',round));
      matches.forEach(match=>{
        const card=make('article',undefined,'mbl-match');
        const head=make('div',undefined,'mbl-match-head');head.append(make('small',match.matchLabel||'Official match'),make('span',match.status||'Scheduled'));card.append(head);
        for(const [name,score] of [[match.teamA,match.scoreA],[match.teamB,match.scoreB]]){
          const team=make('div',undefined,'mbl-match-team');if(match.winner&&match.winner===name)team.classList.add('mbl-match-winner');
          team.append(make('span',name||'TBA'),make('strong',score!==''?score:'–'));card.append(team);
        }
        if(match.scheduledAt)card.append(make('small',match.scheduledAt,'mbl-match-schedule'));
        col.append(card);
      });
      board.append(col);
    }
    section.append(board);return section;
  }
  function standings(results) {
    const target=$('groupStandings'); if(!target)return;
    target.replaceChildren();
    const groups=new Map();
    results.filter(r=>r.stage==='Group Stage'&&r.status==='Final'&&r.teamA&&r.teamB&&r.winner&&[r.teamA,r.teamB].includes(r.winner)).forEach(r=>{
      const group=r.round||'Group Stage';
      if(!groups.has(group))groups.set(group,new Map());
      const members=groups.get(group);
      for(const name of [r.teamA,r.teamB]) {
        if(!members.has(name))members.set(name,{team:name,played:0,win:0,loss:0,forMaps:0,againstMaps:0});
        const m=members.get(name);m.played++;
        if(r.winner===name)m.win++;else m.loss++;
        const mapsFor=Number(name===r.teamA?r.scoreA:r.scoreB);
        const mapsAgainst=Number(name===r.teamA?r.scoreB:r.scoreA);
        if(Number.isInteger(mapsFor)&&Number.isInteger(mapsAgainst)&&r.scoreA!==''&&r.scoreB!=='') {m.forMaps+=mapsFor;m.againstMaps+=mapsAgainst;}
      }
    });
    if(!groups.size)return;
    target.append(make('h3','Group Stage · Standings'));
    const cards=make('div',undefined,'mbl-standings-cards');
    for(const [group,members] of groups) {
      const wrap=make('div',undefined,'mbl-standings-card');wrap.append(make('h4',group));
      const scroll=make('div',undefined,'mbl-standings-scroll');
      const table=make('table',undefined,'mbl-standings');
      const head=make('thead'),hr=make('tr');
      ['Team','P','W','L','Maps'].forEach(t=>hr.append(make('th',t)));head.append(hr);table.append(head);
      const body=make('tbody');
      const sorted=[...members.values()].sort((a,b)=>b.win-a.win || (b.forMaps-b.againstMaps)-(a.forMaps-a.againstMaps) || b.forMaps-a.forMaps || a.team.localeCompare(b.team));
      sorted.forEach(m=>{const tr=make('tr');[m.team,m.played,m.win,m.loss,`${m.forMaps}-${m.againstMaps}`].forEach(v=>tr.append(make('td',v)));body.append(tr);});
      table.append(body);scroll.append(table);wrap.append(scroll);cards.append(wrap);
    }
    target.append(cards);
    target.append(make('p','Standings use completed Group Stage matches only. Teams are ranked by wins, then map differential and maps won; organisers resolve any additional tiebreakers.','mbl-muted'));
  }
  function show(league) {
    const s=league.season;selected=String(s.seasonId);allSeasons=league.seasons||[];
    text('tournamentConfirmed',league.stats.confirmed);
    text('tournamentAvailable',league.stats.available);
    text('tournamentChampion',s.champion||'To be announced');
    text('tournamentRunnerUp',s.runnerUp?`Runner-up: ${s.runnerUp}`:'Grand Finals result not yet published');
    text('tournamentStatus',String(s.status||'').toUpperCase());
    text('tournamentMessage',`MBL ${s.name} · ${nzDate(s.date)} · ${s.maxTeams} team capacity`);
    text('tournamentVenue',s.venueName||'Venue to be announced');
    text('tournamentVenueAddress',s.venueAddress||'Location not yet confirmed');
    text('tournamentPrize',s.prize||'Prize to be announced');
    const map=$('tournamentMap');
    if(map){const place=[s.venueName,s.venueAddress].filter(Boolean).join(', ');map.hidden=!place;if(place)map.href=`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;else map.removeAttribute('href');}
    const selector=$('tournamentSeasonSelect');if(selector){selector.replaceChildren();allSeasons.forEach(season=>{const opt=make('option',`${season.name} · ${season.status}`);opt.value=String(season.seasonId);selector.append(opt);});selector.value=selected;}
    const list=$('tournamentTeams');if(list){list.replaceChildren();if(!league.confirmedTeams.length)list.append(make('p','No confirmed team names published for this season yet.','mbl-muted'));else league.confirmedTeams.forEach((t,i)=>{const pill=make('div',undefined,'mbl-team-pill');pill.append(make('span',String(i+1).padStart(2,'0')),make('strong',t.teamName));list.append(pill);});}
    standings(league.results||[]);
    const brackets=$('tournamentBrackets');if(brackets){brackets.replaceChildren();let available=false;['Group Stage','Upper Bracket','Lower Bracket','Grand Finals','Other'].forEach(stage=>{const elem=matchesForStage(league.results,stage);if(elem){brackets.append(elem);available=true;}});if(!available)brackets.append(make('p','Brackets and results have not been published for this season yet. The organisers can update them in the Admin Dashboard.','mbl-muted'));}
    const history=$('tournamentHistory');if(history){history.replaceChildren();allSeasons.forEach(season=>{const card=make('a',undefined,'mbl-season-card');card.href=`tournaments.html?season=${encodeURIComponent(season.seasonId)}`;if(String(season.seasonId)===selected)card.classList.add('selected');card.append(make('small',`MBL · ${season.status.toUpperCase()}`),make('strong',season.name),make('span',nzDate(season.date)));if(season.champion)card.append(make('em',`Champion: ${season.champion}`));history.append(card);});}
    text('highlightNotesDisplay',s.highlightNotes||`${s.name} highlights will appear here after official photos and videos are available.`);
    const watch=$('highlightWatch'),url=$('highlightVideoLink');
    if(watch&&url){const valid=typeof s.highlightVideo==='string'&&/^https:\/\/[^\s<>]+$/.test(s.highlightVideo);watch.hidden=!valid;if(valid)url.href=s.highlightVideo;else url.removeAttribute('href');}
    const photos=$('highlightGallery');if(photos){photos.replaceChildren();(s.highlightPhotos||'').split(/[\n,]+/).map(x=>x.trim()).filter(x=>/^assets\/gallery\/[a-z0-9_./-]+\.(png|jpg|jpeg|webp)$/i.test(x)&&!x.includes('..')).slice(0,20).forEach(src=>{const img=make('img');img.src=src;img.alt=`${s.name} official tournament highlight photo`;img.loading='lazy';photos.append(img);});}
  }
  async function load(seasonId='') {
    text('tournamentMessage','Loading official tournament details…');
    try{
      const res=seasonId?await fetch(`/api/league?season=${encodeURIComponent(seasonId)}`,{cache:'no-store'}):null;
      const league=res?await res.json():await window.MBLLeague;
      if(res&&!res.ok)throw Error(league.error||'Season unavailable');
      show(league);
      const uri=new URL(location.href);uri.searchParams.set('season',selected);history.replaceState(null,'',uri);
    } catch(error){text('tournamentMessage',`Tournament information unavailable: ${error.message}. Please refresh or contact the organisers.`);}
  }
  $('tournamentSeasonSelect')?.addEventListener('change',e=>load(e.target.value));
  const initial=new URLSearchParams(location.search).get('season');
  load(/^\d{1,4}$/.test(initial||'')?initial:'');
})();
