/* Season 1 is the fallback when opening a copy offline or before the first migration. */
(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  const node=(tag,cls,text)=>{
    const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;
  };
  const link=(url,text,cls)=>{const a=node('a',cls,text);a.href=url;return a;};
  const uid=x=>/^[0-9a-f-]{36}$/.test(x);
  const local=x=>/^assets\/gallery\/[a-z0-9_./-]+\.(jpg|jpeg|webp|png)$/i.test(x)&&!x.includes('..');
  const photoURL=(sid,id,admin=false)=>local(id)?id:uid(id)?('/api/'+(admin?'admin/':'')+'gallery/'+sid+'/'+id):'';
  const slug=id=>{
    const n=id.match(/^assets\/gallery\/gallery-([1-5])\./);
    return n?['','champions','runners-up','third-place','bracket','hosts'][+n[1]]:'shot-'+id.replaceAll('/','-');
  };
  const legacy=row=>{
    const first=row.seasonId==='1',s=row.legacy||{};
    const photos=first?['TPG · Champions','Control Alt Defeat · Runners-up','Akkidoz · Third place','Final playoff bracket','Bagsic Law organisers'].map((caption,i)=>({caption,id:'assets/gallery/gallery-'+(i+1)+(i===3?'.png':'.jpg')})):[];
    for(const raw of (s.photos||'').split(/[\n,]+/)){
      const id=raw.trim();
      if(local(id)&&!photos.some(p=>p.id===id))photos.push({id,caption:''});
    }
    const names=first?['TPG','Control Alt Defeat','Akkidoz']:[s.champion||'',s.runnerUp||'',''];
    return {photos,cover:photos[0]?.id||'',summary:s.summary||(first?'TPG beat Control Alt Defeat 3–0 in the Grand Final.':''),video:s.video||'',
      podium:first,gallery:true,home:true,winnerScore:first?'3':'',runnerScore:first?'0':'',
      teams:names.map((name,i)=>({name,photo:first?photos[i].id:''}))};
  };
  function safeVideo(url){
    try{const u=new URL(url);if(u.protocol==='https:'&&!u.username&&!u.password)return u;}catch{}
    return null;
  }
  function film(url){
    const u=safeVideo(url); if(!u)return null;
    const box=node('div','season-film');
    const match=u.hostname==='drive.google.com'&&u.pathname.match(/^\/file\/d\/([\w-]+)\/(?:view|preview)/);
    if(match){
      const key=u.searchParams.get('resourcekey'),f=node('iframe');
      f.src='https://drive.google.com/file/d/'+match[1]+'/preview'+(key?'?resourcekey='+encodeURIComponent(key):'');
      f.title='Tournament video highlights';f.loading='lazy';f.allowFullscreen=true;
      box.append(f);
    }
    const a=link(u.href,match?'Watch on Google Drive ↗':'Watch highlights ↗','btn secondary');
    a.target='_blank';a.rel='noopener noreferrer';box.append(a);
    return box;
  }
  window.MBLMedia={node,photoURL,legacy,uid,safeVideo,film};
  if($('season-media'))return;
  const seasonOne={seasonId:'1',name:'Season 1',date:'2026-12-12',status:'completed'};
  const hall=$('hall-of-champions'),archive=$('tournamentSeasonSelect'),album=$('league-album');
  let catalog=[],jumped=false,activePosterSeason='';
  const ready=fetch('/api/gallery',{cache:'no-store'}).then(async res=>{
    if(!res.ok)throw Error('Unavailable');
    const data=await res.json();if(!Array.isArray(data.catalog))throw Error('Bad archive');
    activePosterSeason=data.activeSeasonId;
    return data.catalog;
  }).catch(()=>[seasonOne]).then(list=>{
    if(!list.some(x=>x.seasonId==='1'))list.push(seasonOne);
    catalog=list.map(x=>({...x,doc:x.managed?x.doc:legacy(x)})).sort((a,b)=>Number(b.seasonId)-Number(a.seasonId));
  });
  function tabs(items,selected,update){
    const nav=node('nav','collection-tabs');nav.setAttribute('aria-label','Choose a season');
    for(const item of items){
      const b=node('button','',item.name);b.type='button';b.setAttribute('aria-pressed',String(item===selected));b.addEventListener('click',()=>update(item));nav.append(b);
    }
    return nav;
  }
  const date=s=>/^\d{4}-\d\d-\d\d$/.test(s)?new Intl.DateTimeFormat('en-NZ',{day:'numeric',month:'long',year:'numeric'}).format(new Date(s+'T12:00:00')):'';
  const gallery=x=>'gallery.html?season='+x.seasonId;
  function drawPodium(x){
    if(!hall)return;
    if(!x?.doc?.podium){hall.hidden=true;return;}
    hall.hidden=false;
    if(archive&&!jumped&&location.hash==='#hall-of-champions'){
      jumped=true;requestAnimationFrame(()=>hall.scrollIntoView({block:'start'}));
    }
    const d=x.doc,first=x.seasonId==='1';
    hall.querySelector('.champ-ribbon span:last-child').textContent=x.name;
    hall.querySelector('.champ-day').textContent=[first?'Auckland':'',date(x.date)].filter(Boolean).join(' · ');
    d.teams.forEach((t,i)=>{
      const seat=hall.querySelector('.rank-'+(i+1));
      seat.querySelector('h3').textContent=t.name;
      seat.setAttribute('aria-label',['Champions','Runners-up','Third place'][i]+' · '+t.name+' · View the '+x.name+' team photo');
      const img=seat.querySelector('img');
      img.src=photoURL(x.seasonId,t.photo);img.alt=t.name+' at the '+x.name+' awards';
      seat.href=d.gallery?gallery(x)+'#'+slug(t.photo):img.src;
    });
    hall.querySelector('.champ-result').replaceChildren(node('span','','Grand Final'),node('b','',d.teams[0].name),node('strong','',d.winnerScore+'–'+d.runnerScore),node('b','',d.teams[1].name));
    const actions=hall.querySelector('.champ-links');
    actions.replaceChildren(link(archive?'#directory':'tournaments.html?season='+x.seasonId+'#directory',first?'All 12 teams →':'Teams & results →'));
    if(d.gallery)actions.append(link(gallery(x),x.name+' gallery →'));
  }
  if(hall&&!archive)ready.then(()=>{
    const items=catalog.filter(x=>x.doc?.podium&&x.doc.home);
    function pick(x){
      drawPodium(x);
      hall.querySelector('.collection-tabs')?.remove();
      if(items.length>1)hall.querySelector('.champ-day').after(tabs(items,x,pick));
    }
    pick(items[0]);
  });
  function photosInOrder(doc){
    const cover=doc.photos.find(p=>p.id===doc.cover);
    return cover?[cover,...doc.photos.filter(p=>p!==cover)]:doc.photos;
  }
  function renderAlbum(){
    const items=catalog.filter(x=>x.doc?.gallery&&(x.doc.photos.length||x.doc.video||x.doc.summary));
    const container=album.querySelector('.container');
    const pick=(x,navigate=true)=>{
      if(navigate)history.replaceState(null,'',gallery(x));
      container.replaceChildren();
      if(!x){container.append(node('p','', 'New season photos will appear here after publication.'));return;}
      const d=x.doc,top=node('div','album-top'),title=node('div');
      title.append(node('p','eyebrow',date(x.date)||'Bagsic Law League'),node('h2','',x.name+' highlights'));
      top.append(title,link('tournaments.html?season='+x.seasonId,'Teams & results →','text-link'));
      container.append(tabs(items,x,pick),top);
      if(d.summary)container.append(node('p','album-story',d.summary));
      const movie=film(d.video);if(movie)container.append(movie);
      const grid=node('div','match-photos collection-grid');
      photosInOrder(d).forEach((p,i)=>{
        const caption=p.caption||x.name+' · Photo '+(i+1),a=link(photoURL(x.seasonId,p.id),undefined,'match-photo');
        a.dataset.label=caption;a.id=slug(p.id);
        a.setAttribute('aria-label','Enlarge '+caption);
        const frame=node('div','photo-frame'),img=node('img');
        img.src=a.href;img.alt=caption;img.loading=i<3?'eager':'lazy';img.decoding='async';
        frame.append(img,node('span','','⤢'));a.append(frame,node('strong','photo-legend',caption));grid.append(a);
      });
      container.append(grid);
      window.dispatchEvent(new CustomEvent('mbl:album',{detail:{seasonId:navigate?x.seasonId:''}}));
    };
    const selected=new URLSearchParams(location.search).get('season')||(['#champions','#runners-up','#third-place','#bracket','#hosts'].includes(location.hash)?'1':'');
    pick(items.find(x=>x.seasonId===selected)||items[0],false);
  }
  // Poster publication is independent of a season's photos and standings.
  function renderPosters(){
    const section=document.querySelector('.poster-library');
    if(!section||!window.MBLPaintPoster)return;
    const copy=section.querySelector('.gallery-poster-copy'),note=node('p','poster-history');
    const items=catalog.filter(x=>x.posterLive);
    if(!items.length){section.hidden=true;return;}
    section.hidden=false;
    const requested=new URLSearchParams(location.search).get('season');
    copy.querySelector('h2').after(note);
    const nav=node('nav','collection-tabs');
    nav.setAttribute('aria-label','Choose event poster');
    note.before(nav);
    function pick(row){
      const archive=row.seasonId==='1'&&row.posterLive==='original';
      copy.querySelector('.eyebrow').textContent='MBL · '+row.name.toUpperCase();
      copy.querySelector('.lede').textContent=row.posterLive?[date(row.date),row.venueName].filter(Boolean).join(' · '):'No poster published for this season.';
      note.hidden=!archive;
      note.textContent=archive?'Archived artwork. The venue changed after this poster was made. Season 1 took place at Howick Pakuranga Netball Centre.':'';
      nav.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sid===row.seasonId)));
      window.MBLPaintPoster(row);
    }
    for(const x of items){
      const b=node('button','',x.name);b.type='button';b.dataset.sid=x.seasonId;
      b.onclick=()=>pick(x);nav.append(b);
    }
    const byId=id=>catalog.find(x=>x.seasonId===id);
    pick(byId(requested)||byId(activePosterSeason)||items[0]);
    window.addEventListener('mbl:album',e=>{if(e.detail?.seasonId&&byId(e.detail.seasonId))pick(byId(e.detail.seasonId));});
  }
  if(album)ready.then(renderPosters);
  if(album)ready.then(renderAlbum);
  if(archive){
    const render=()=>ready.then(()=>{
      const view=window.mblSelectedResult;if(!view)return;
      const s=view.season,first=view.archived;
      $('seasonHighlights').hidden=false;
      const x=catalog.find(item=>item.seasonId===s.seasonId)||{...s,legacy:{photos:s.highlightPhotos,video:s.highlightVideo,summary:s.highlightNotes}};
      if(x.doc===undefined)x.doc=legacy(x);
      const d=x.doc;
      drawPodium(x);
      if(d?.podium){
        $('tournamentChampion').textContent=d.teams[0].name;
        $('tournamentRunnerUp').textContent='Runner-up · '+d.teams[1].name;
        $('scoresNote').textContent=d.teams[0].name+' won the Grand Final '+d.winnerScore+'–'+d.runnerScore+' against '+d.teams[1].name+'. '+d.teams[2].name+' finished third.';
        if(first){$('tournamentAvailable').textContent=d.winnerScore+'–'+d.runnerScore;$('slotsNote').textContent=d.teams[0].name+' vs '+d.teams[1].name;}
      }else if(x.managed){
        $('tournamentChampion').textContent='To be announced';$('tournamentRunnerUp').textContent='Podium not published';
        $('scoresNote').textContent='See the official match results below.';
      }
      if(x.managed&&!d?.gallery)$('seasonHighlights').hidden=true;
      const show=d?.gallery&&(d.photos.length||d.video||d.summary);
      $('seasonOneAlbum').hidden=!show;$('seasonOneAlbum').href=gallery(x);$('seasonOneAlbum').textContent='View '+x.name+' gallery';
      $('highlightNotesDisplay').textContent=show?d.summary||x.name+' highlights':'Highlights will appear here when published.';
      $('highlightWatch').hidden=true;
      const grid=$('highlightGallery');grid.replaceChildren();
      $('seasonHighlights').querySelector('.season-film')?.remove();
      if(show){
        const video=film(d.video);if(video)grid.before(video);
        const podium=new Set(d.podium?d.teams.map(t=>t.photo):[]);
        photosInOrder(d).filter(p=>!podium.has(p.id)).slice(0,6).forEach(p=>{
          const a=link(gallery(x)+'#'+slug(p.id)),img=node('img');
          img.alt=p.caption||x.name+' photo';img.src=photoURL(x.seasonId,p.id);img.loading='lazy';a.append(img);grid.append(a);
        });
      }
    });
    window.addEventListener('mbl:result-view',render);if(window.mblSelectedResult)render();
  }
})();
