/* MBL sponsor display shared by the public pages and the organiser preview. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const tiers=['Platinum','Gold','Silver','Bronze','Community'];
 const local=new Set(['secure-visa','ab-express','automotix','jinapay-atbp']);
 function el(tag,cls,text){
   const n=document.createElement(tag);
   if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;
 }
 function link(text,url,cls='sp-link'){
   const a=el('a',cls,text);a.href=url;return a;
 }
 function safeLink(url){
   try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password&&/^https:\/\/[a-z0-9.-]+(?::\d{1,5})?(?:[/?#][^\s\\]*)?$/i.test(url)?u.href:'';}catch{return '';}
 }
 function src(sid,id,admin){
   if(local.has(id))return 'assets/sponsor-'+id+'.webp';
   return '/api/'+(admin?'admin/':'')+'sponsors/'+encodeURIComponent(sid)+'/'+encodeURIComponent(id);
 }
 function artwork(sid,id,alt,admin=false){
   const img=el('img',local.has(id)?'sp-art':'');
   img.src=src(sid,id,admin);img.alt=alt;img.loading='lazy';img.decoding='async';
   img.addEventListener('error',()=>img.replaceWith(el('span','sp-noart',alt||'Image unavailable')),{once:true});
   return img;
 }
 function tile(sid,item,preview,compact=false){
   const dest=safeLink(item.url),node=el(dest?'a':'article','sp-tile sp-'+item.tier.toLowerCase()+(compact?' is-slide':''));
   if(dest){node.href=dest;node.target='_blank';node.rel='noopener noreferrer sponsored';node.setAttribute('aria-label',item.name+' (opens in a new tab)');}
   if(item.banner&&!compact){
     const banner=el('div','sp-banner');banner.append(artwork(sid,item.banner,item.name+' banner',preview));node.append(banner);
   }
   const logo=el('div','sp-logo');logo.append(artwork(sid,item.logo,item.name,preview));
   const copy=el('div','sp-copy');
   const h=el('h4','',item.name); if(dest){const icon=el('span','sp-ext','↗');icon.setAttribute('aria-hidden','true');h.append(icon);}copy.append(h);
   if(!compact&&item.description)copy.append(el('p','',item.description));
   node.append(logo,copy);
   return node;
 }
 function directory(root,season,items,preview){
   for(const tier of tiers){
     const group=items.filter(it=>it.tier===tier);
     if(!group.length)continue;
     const section=el('section','sp-tier sp-'+tier.toLowerCase());
     const h=el('h3','sp-cap',tier+(group.length===1?' partner':' partners'));
     const cards=el('div','sp-cards');
     group.forEach(it=>cards.append(tile(season.seasonId,it,preview)));
     section.append(h,cards);root.append(section);
   }
 }
 function button(label,mark){
   const b=el('button','sp-control',mark);b.type='button';b.setAttribute('aria-label',label);b.title=label;return b;
 }
 function slideshow(root,season,items,preview,settings,title,disposers){
   if(!items.length)return;
   const section=el('section','sp-roll'), head=el('div','sp-row');
   section.setAttribute('aria-label',title);
   section.setAttribute('aria-roledescription','carousel');
   const controls=el('div','sp-controls'), info=el('span','sp-counter');
   const prev=button('Previous sponsors','‹'),next=button('Next sponsors','›'),play=button('Pause slideshow','Ⅱ');
   controls.append(info,prev,play,next);head.append(el('h3','sp-cap',title),controls);
   const rail=el('div','sp-rail');rail.dataset.count=String(items.length);
   items.forEach(it=>rail.append(tile(season.seasonId,it,preview,true)));
   section.append(head,rail);root.append(section);
   const reduced=matchMedia('(prefers-reduced-motion: reduce)');
   let playing=settings.auto&&!reduced.matches,hover=false,timer,frame;
   const step=()=>rail.children[1]?rail.children[1].offsetLeft-rail.children[0].offsetLeft:rail.clientWidth;
   const max=()=>Math.max(0,rail.scrollWidth-rail.clientWidth);
   const idx=()=>Math.round(rail.scrollLeft/(step()||1));
   function show(){
     controls.hidden=max()<=2;
     info.textContent=(idx()+1)+' / '+(Math.round(max()/(step()||1))+1);
     const state=playing?'Pause slideshow':'Play slideshow';
     play.textContent=playing?'Ⅱ':'▶';play.title=state;play.setAttribute('aria-label',state);
   }
   function move(dir){
     const x=dir>0&&rail.scrollLeft>=max()-2?0:dir<0&&rail.scrollLeft<2?max():step()*(idx()+dir);
     rail.scrollTo({left:x,behavior:reduced.matches?'instant':'smooth'});
   }
   function restart(){
     clearInterval(timer);
     if(playing)timer=setInterval(()=>{
       if(!section.isConnected){clearInterval(timer);return;}
       if(!document.hidden&&!hover&&max()>2&&!rail.contains(document.activeElement))move(1);
     },settings.seconds*1000);
     show();
   }
   play.onclick=()=>{playing=!playing;restart();};
   prev.onclick=()=>{move(-1);restart();};next.onclick=()=>{move(1);restart();};
   rail.onscroll=show;
   rail.onmouseenter=()=>{hover=true;};rail.onmouseleave=()=>{hover=false;};
   rail.onpointerdown=()=>clearInterval(timer);rail.onpointerup=rail.onpointercancel=restart;
   rail.tabIndex=0;rail.setAttribute('aria-label','Sponsor logos. Swipe or use the arrow keys.');
   rail.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();move(e.key==='ArrowRight'?1:-1);restart();}};
   const observer=new ResizeObserver(show);observer.observe(rail);frame=requestAnimationFrame(restart);
   disposers.push(()=>{observer.disconnect();clearInterval(timer);cancelAnimationFrame(frame);});
 }
 function invitation(season,preview,pitch){
   const box=el('section','sp-join'+(pitch?' sp-open':''));
   const body=el('div','sp-invite');
   body.append(el('p','sp-kicker','Partner with MBL'),el('h2','',pitch?'Become an official '+season.name+' sponsor':'Support the league'),
     el('p','sp-description',pitch?'Put your brand in front of Auckland’s Mobile Legends community and help local teams compete.':'Talk to the MBL organisers about sponsoring an upcoming tournament.'));
   const actions=el('div','sp-actions');
   actions.append(link('Become a sponsor  →','contact.html?topic=sponsorship','sp-button sp-primary'));
   if(season.live.pdf){
     const pdf=link('Sponsorship packages ↓',src(season.seasonId,season.live.pdf,preview),'sp-button');
     pdf.download='MBL-Season-'+season.seasonId+'-Sponsorship.pdf';
     pdf.title='Download sponsorship packages (PDF)';actions.append(pdf);
   }
   box.append(body,actions);return box;
 }
 const sorted=doc=>doc.items.filter(i=>i.enabled).sort((a,b)=>a.order-b.order||a.name.localeCompare(b.name));
 function render(root,data,sid,home,preview=false){
   root._disposeSponsors?.();root.replaceChildren();
   const disposers=[];root._disposeSponsors=()=>disposers.splice(0).forEach(fn=>fn());
   const season=data.catalog.find(s=>s.seasonId===sid)||data.catalog[0];
   const doc=season.live,all=sorted(doc),items=home?all.filter(it=>it.home):all;
   const deck=el('div','sp-deck');
   const isActive=home||data.activeSeasonId===season.seasonId;
   const featured=items.filter(it=>['Platinum','Gold'].includes(it.tier)||!doc.slide||!it.slide);
   const slides=items.filter(it=>it.slide);
   const fallback=doc.showPast&&data.catalog.filter(s=>+s.seasonId<+season.seasonId&&sorted(s.live).some(it=>it.home)).sort((a,b)=>b.seasonId-a.seasonId)[0];
   if(!all.length&&isActive)deck.append(invitation(season,preview,true));
   if(items.length){
     const row=el('div','sp-row sp-title'),label=el('div');
     label.append(el('p','sp-kicker',season.name+(isActive?'':' archive')),el('h2','',isActive?'Our official partners':'Thank you to our partners'));
     row.append(label);
     if(home)row.append(link('Meet our sponsors  →','sponsors.html?season='+season.seasonId));
     deck.append(row);
     if(home){
       directory(deck,season,featured,preview);
       if(doc.slide&&(slides.length>1||slides.some(it=>!featured.includes(it))))slideshow(deck,season,slides,preview,doc,'Partner spotlight',disposers);
     }else{
       directory(deck,season,items,preview);
     }
   }else if(!all.length&&isActive&&fallback){
     const previous=sorted(fallback.live).filter(it=>it.home);
     const eligible=previous.filter(it=>it.slide);
     if(doc.slide&&fallback.live.slide&&eligible.length){
       slideshow(deck,fallback,eligible,preview,doc,fallback.name+' partners',disposers);
       const fixed=previous.filter(it=>!it.slide);
       if(fixed.length){
         const row=el('div','sp-cards');fixed.forEach(it=>row.append(tile(fallback.seasonId,it,preview,true)));deck.append(row);
       }
     }
     else{
       deck.append(el('h3','sp-cap',fallback.name+' partners'));
       const cards=el('div','sp-cards');previous.forEach(it=>cards.append(tile(fallback.seasonId,it,preview,true)));deck.append(cards);
     }
     deck.append(link('View '+fallback.name+' sponsors  →','sponsors.html?season='+fallback.seasonId));
   }else if(!isActive&&!items.length)deck.append(el('p','sp-muted','No sponsors have been listed for '+season.name+' yet.'));
   if(all.length||!isActive)deck.append(invitation(season,preview,false));
   if(home&&!items.length&&(all.length||!fallback))deck.append(link('Browse all seasons  →','sponsors.html'));
   root.append(deck);
 }
 window.MBLSponsors={render,el,src,safeLink,tiers,artwork,sorted};
 const root=$('sponsorDisplay');if(!root)return;
 const select=$('sponsorSeason'),home=!select;
 let feed;
 function refresh(){
   if(!feed)return;
   const sid=home?feed.activeSeasonId:select.value;
   render(root,feed,sid,home);
   if(!home){
     const s=feed.catalog.find(x=>x.seasonId===sid);
     $('sponsorSeasonLabel').textContent='MBL · '+s.name+(sid===feed.activeSeasonId?'':' archive');
   }
 }
 let run=0;
 async function load(){
   const ticket=++run;
   try{
     const r=await fetch('/api/sponsors',{cache:'no-store'});
     const d=await r.json();if(!r.ok||!d.catalog?.length)throw Error();
     if(ticket!==run)return;
     feed=d;
     if(!home){
       const sid=new URL(location.href).searchParams.get('season');
       select.replaceChildren(...d.catalog.slice().sort((a,b)=>b.seasonId-a.seasonId).map(s=>new Option(s.name+(s.seasonId===d.activeSeasonId?' · Current':''),s.seasonId)));
       select.value=d.catalog.some(s=>s.seasonId===sid)?sid:d.activeSeasonId;
       if(!select.value)select.selectedIndex=0;
       $('sponsorPick').hidden=false;
     }
     refresh();
   }catch{if(!feed&&$('sponsorOffline'))$('sponsorOffline').textContent='The sponsor list is temporarily unavailable. Please try again when connected.';}
 }
 if(select)select.onchange=()=>{const u=new URL(location.href);u.searchParams.set('season',select.value);history.replaceState({},'',u);refresh();};
 load();
 window.addEventListener('pageshow',e=>{if(e.persisted)load();});
 window.addEventListener('storage',e=>{if(e.key==='mbl-sponsors-published'||e.key==='mbl-public-update-v4')load();});
})();
