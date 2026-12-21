/* Read-only public team directory, brackets and permanent historical season archive. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const make=(tag,value,cls)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=String(value);if(cls)e.className=cls;return e;};
  const text=(id,value)=>{if($(id))$(id).textContent=String(value);};
  const nzDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')?new Intl.DateTimeFormat('en-NZ',{timeZone:'Pacific/Auckland',dateStyle:'long'}).format(new Date(value+'T12:00:00+13:00')):'To be announced';
  let allSeasons=[], selected='';
  // Season 1 was held before online registration. These public team names are
  // local archive data only. They never enter the current registration queue.
  const firstSeasonTeams = [
    'Team Ikaw lang sapat na', 'Akkidoz', 'TPG', 'tiil', 'Lagnat', 'Zaman Eagles',
    'Double G and Friends', 'Good Omen', 'Control Alt Defeat (CAD)', 'Impromptu Gaming',
    'PPIA Wolves', 'PPIA WKWKWK'
  ];
  const firstSeason = {
    seasonId:'1', name:'Season 1', date:'2026-12-12', status:'completed',
    champion:'TPG', runnerUp:'Control Alt Defeat (CAD)', prize:'NZ$1,000',
    venueName:'Howick Pakuranga Netball Centre',venueAddress:'Lloyd Elsmore Park, Pakuranga, Auckland, New Zealand'
  };
  const album = [
    ['gallery-1.jpg','champions','Season 1 champions TPG'],
    ['gallery-2.jpg','runners-up','Runners-up Control Alt Defeat (CAD)'],
    ['gallery-3.jpg','third-place','Third place, Akkidoz'],
    ['gallery-4.png','bracket','Final playoff bracket'],
    ['gallery-5.jpg','hosts','Bagsic Law organisers']
  ];
  const grandFinal = {stage:'Grand Finals',round:'Grand final',matchLabel:'Season 1',status:'Final',
    teamA:'TPG',teamB:'Control Alt Defeat (CAD)',winner:'TPG',scoreA:3,scoreB:0};
  function withArchive(league) {
    const seasons=(league.seasons||[]).filter(s=>String(s.seasonId)!=='1');
    seasons.push({...firstSeason});
    if(String(league.season.seasonId)!=='1')return {...league,seasons};
    const season={...firstSeason,...league.season,status:'completed'};
    season.champion=season.champion||firstSeason.champion;
    if(!season.runnerUp||season.runnerUp.toUpperCase()==='CONTROL ALT DEFEAT')season.runnerUp=firstSeason.runnerUp;
    const results=[...(league.results||[])];
    if(!results.some(m=>m.stage==='Grand Finals'))results.push(grandFinal);
    return {season,seasons,results,confirmedTeams:firstSeasonTeams.map(teamName=>({teamName})),
      stats:{confirmed:firstSeasonTeams.length,available:0}};
  }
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
  function show(data) {
    const league=withArchive(data);
    const archived=String(league.season.seasonId)==='1';
    $('hall-of-champions').hidden=true;
    text('teamCountTitle',archived?'REGISTERED TEAMS':'CONFIRMED TEAMS');
    text('teamCountNote',archived?'Season 1 entries':'Official approved entries');
    text('slotsTitle',archived?'GRAND FINAL':'AVAILABLE SLOTS');
    text('slotsNote',archived?'TPG vs Control Alt Defeat':'Current registration availability');
    text('teamHeading',archived?'Season 1 registered teams.':'Confirmed teams.');
    text('teamDescription',archived?'All 12 teams from the first MBL tournament in Auckland. See the playoff bracket below for final standings.':'Only team names appear here. Captains, contact details and payment evidence stay private.');
    text('scoresNote',archived?'TPG won the title. Control Alt Defeat finished second and Akkidoz took third place.':'Group stage, upper bracket, lower bracket and Grand Finals.');
    $('tournamentTeams').classList.toggle('season-one-grid', archived);
    $('bracketArt').hidden=$('seasonOneAlbum').hidden=!archived;
    const s=league.season;selected=String(s.seasonId);allSeasons=league.seasons||[];
    text('tournamentConfirmed',league.stats.confirmed);
    text('tournamentAvailable',archived?'3–0':league.stats.available);
    text('tournamentChampion',s.champion||'To be announced');
    text('tournamentRunnerUp',s.runnerUp?`Runner-up: ${s.runnerUp}`:'Grand Finals result not yet published');
    text('tournamentStatus',String(s.status||'').toUpperCase());
    text('tournamentMessage',archived?'MBL Season 1 · 12 December 2026 · 12 registered teams':`MBL ${s.name} · ${nzDate(s.date)} · ${s.maxTeams} team capacity`);
    text('tournamentVenue',s.venueName||'Venue to be announced');
    text('tournamentVenueAddress',s.venueAddress||'Location not yet confirmed');
    text('tournamentPrize',s.prize||'Prize to be announced');
    const map=$('tournamentMap');
    if(map){const place=[s.venueName,s.venueAddress].filter(Boolean).join(', ');map.hidden=!place;if(place)map.href=`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;else map.removeAttribute('href');}
    const selector=$('tournamentSeasonSelect');if(selector){selector.replaceChildren();allSeasons.forEach(season=>{const opt=make('option',`${season.name} · ${season.status}`);opt.value=String(season.seasonId);selector.append(opt);});selector.value=selected;}
    const list=$('tournamentTeams');if(list){list.replaceChildren();if(!league.confirmedTeams.length)list.append(make('p','No confirmed team names published for this season yet.','mbl-muted'));else league.confirmedTeams.forEach((t,i)=>{const pill=make('div',undefined,'mbl-team-pill');pill.append(make('span',String(i+1).padStart(2,'0')),make('strong',t.teamName));list.append(pill);});}
    standings(league.results||[]);
    const brackets=$('tournamentBrackets');if(brackets){brackets.replaceChildren();let available=false;['Group Stage','Upper Bracket','Lower Bracket','Grand Finals','Other'].forEach(stage=>{const elem=matchesForStage(league.results,stage);if(elem){brackets.append(elem);available=true;}});if(!available)brackets.append(make('p','Brackets and results have not been published for this season yet. Check back for the official draw.','mbl-muted'));}
    const history=$('tournamentHistory');if(history){history.replaceChildren();allSeasons.forEach(season=>{const card=make('a',undefined,'mbl-season-card');card.href=`tournaments.html?season=${encodeURIComponent(season.seasonId)}`;if(String(season.seasonId)===selected)card.classList.add('selected');card.append(make('small',`MBL · ${season.status.toUpperCase()}`),make('strong',season.name),make('span',nzDate(season.date)));if(season.champion)card.append(make('em',`Champion: ${season.champion}`));history.append(card);});}
    window.mblSelectedResult={season:s,archived};
    window.dispatchEvent(new Event('mbl:result-view'));
  }
  let requestNumber=0;
  async function load(seasonId='') {
    const ticket=++requestNumber;
    // Show the published archive immediately, including during a Render cold start.
    if(seasonId==='1'){
      const seasons=allSeasons.length?allSeasons:[{seasonId:'2',name:'Season 2',status:'Current',date:'2027-05-01'}];
      show({season:firstSeason,seasons});
      const uri=new URL(location.href);uri.searchParams.set('season','1');history.replaceState(null,'',uri);
    } else text('tournamentMessage','Loading official tournament details…');
    try{
      const res=seasonId?await fetch(`/api/league?season=${encodeURIComponent(seasonId)}`,{cache:'no-store'}):null;
      const league=res?await res.json():await window.MBLLeague;
      if(ticket!==requestNumber)return;
      if(seasonId&&String(league?.season?.seasonId)!==seasonId)throw Error('Season unavailable');
      if(res&&!res.ok)throw Error(league.error||'Season unavailable');
      show(league);
      const uri=new URL(location.href);uri.searchParams.set('season',selected);history.replaceState(null,'',uri);
     } catch(error){
      if(ticket!==requestNumber||seasonId==='1')return;
      text('tournamentMessage','Tournament details are temporarily unavailable. Please refresh or contact the organisers.');
      if(selected){$('tournamentSeasonSelect').value=selected;}
      else {
        text('tournamentTeams','Teams unavailable.');text('tournamentStatus','Unavailable');
        const last=make('option','Season 1 · completed');last.value='1';
        const empty=make('option','Unavailable');empty.value='';
        $('tournamentSeasonSelect').replaceChildren(empty,last);
      }
    }
  }
  $('tournamentSeasonSelect')?.addEventListener('change',e=>{
    if(['#directory','#hall-of-champions'].includes(location.hash))history.replaceState(null,'',location.pathname+location.search);
    load(e.target.value);
  });
  const initial=new URLSearchParams(location.search).get('season');
  load(/^\d{1,4}$/.test(initial||'')?initial:'');
})();
