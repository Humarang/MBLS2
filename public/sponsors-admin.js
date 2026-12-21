(() => {
 'use strict';
 const $=id=>document.getElementById(id),panel=$('sponsors-admin'),ui=window.MBLSponsors;
 const api='/api/admin/sponsors',cl=v=>JSON.parse(JSON.stringify(v)),el=ui.el;
 let feed,season,doc,selected,dirty=false,busy=false;
 const fields={spName:'name',spTier:'tier',spOrder:'order',spUrl:'url',spDesc:'description',spEnabled:'enabled',spHome:'home',spSlide:'slide'};
 const options={spRoll:'slide',spPast:'showPast',spAuto:'auto',spSeconds:'seconds'};
 function status(text,error=false){
   $('spError').hidden=!error;$('spError').textContent=error?text:'';
   $('spState').textContent=error?'Action needed':text;
   $('spFootNote').textContent=text;
   $('spFootNote').classList.toggle('sp-danger',error);
   if(error) $('spError').scrollIntoView({block:'nearest'});
 }
 function change(){
   dirty=true;status('Unsaved changes in '+season.name+'. Save a draft or publish to keep them.');
 }
 function block(flag){
   busy=flag;$('spFields').disabled=flag||!doc;$('spReload').disabled=flag;
   $('spSeason').disabled=flag||!doc;$('spClose').disabled=flag;
 }
 async function request(url,body){
   const opts={cache:'no-store',credentials:'same-origin',headers:{'X-MBL-Admin':'1'}};
   if(body){opts.method='POST';opts.headers['Content-Type']='application/json';opts.body=JSON.stringify(body);}
   const res=await fetch(url,opts);
   if(res.status===401)throw Error('Sign in again to manage sponsors.');
   const data=await res.json().catch(()=>null);
   if(!res.ok||!data)throw Error(data?.error||'Could not reach the sponsor service. Check the deployment and try again.');
   return data;
 }
 function leave(){
   return !dirty||confirm('Discard unsaved changes to '+season.name+' sponsors?');
 }
 function show(){
   panel.hidden=false;
   if(!feed&&!busy)reload();
   requestAnimationFrame(()=>panel.scrollIntoView({block:'start'}));
 }
 async function reload(){
   if(busy||!leave())return;
   block(true);status('Loading sponsors…');
   try{
     const response=await request(api);
     if(!response.catalog?.length)throw Error('Save a season in Season Manager first.');
     feed=response;feed.catalog.sort((a,b)=>b.seasonId-a.seasonId);
     $('spSeason').replaceChildren(...feed.catalog.map(s=>new Option(s.name+(s.seasonId===feed.activeSeasonId?' · Current':''),s.seasonId)));
     choose(season?.seasonId||feed.activeSeasonId);
   }catch(e){status(e.message,true);}finally{block(false);}
 }
 function choose(id,index=0){
   season=feed.catalog.find(s=>s.seasonId===id)||feed.catalog[0];
   doc=cl(season.draft);dirty=false;$('spSeason').value=season.seasonId;
   const destinations=feed.catalog.filter(s=>s!==season).sort((a,b)=>a.seasonId-b.seasonId);
   $('spTarget').replaceChildren(...destinations.map(s=>new Option(s.name,s.seasonId)));
   const next=destinations.find(s=>+s.seasonId>+season.seasonId);
   if(next)$('spTarget').value=next.seasonId;
   for(const [id,key] of Object.entries(options))write($(id),doc[key]);
   settings();select(doc.items[index]||doc.items[0]);
   const draft=JSON.stringify(doc)!==JSON.stringify(season.live);
   status(season.name+' · '+season.live.items.length+' currently published'+(draft?' · Private changes saved':''));
 }
 function settings(){
   $('spAuto').disabled=!doc.slide;$('spSeconds').disabled=!doc.slide||!doc.auto;
   $('spClearPdf').hidden=$('spDownload').hidden=!doc.pdf;
   if(doc.pdf)$('spDownload').href=ui.src(season.seasonId,doc.pdf,true);
 }
 const entries=new WeakMap();
 function list(){
   const slot=$('spList');$('spTotal').textContent='('+doc.items.length+'/40)';
   $('spListNote').textContent=doc.items.length?'Select a sponsor to edit. All changes apply only to '+season.name+'.':'No sponsors yet. You can publish a proposal before adding partners.';
   $('spNew').disabled=doc.items.length>=40;
   const ordered=doc.items.slice().sort((a,b)=>a.order-b.order||a.name.localeCompare(b.name));
   ordered.forEach((it,i)=>{
     let b=entries.get(it);
     if(!b){
       b=el('button','sp-record');b.type='button';
       const txt=el('span','');txt.append(el('b'),el('small'));
       b.append(el('span','sp-mini'),txt,el('span','sp-index'));
       b.onclick=()=>{select(it);if(matchMedia('(max-width: 800px)').matches)$('spEdit').scrollIntoView({block:'start'});};
       entries.set(it,b);
     }
     b.setAttribute('aria-pressed',String(it===selected));
     if(b.dataset.logo!==it.logo){
       b.dataset.logo=it.logo;
       b.firstChild.replaceChildren(it.logo?ui.artwork(season.seasonId,it.logo,'',true):'+');
     }
     b.querySelector('b').textContent=it.name||'New sponsor';
     b.querySelector('small').textContent=it.tier+' · '+(it.enabled?'Included':'Draft only');
     b.lastChild.textContent='#'+it.order;
     if(b!==slot.children[i])slot.insertBefore(b,slot.children[i]||null);
   });
   while(slot.children.length>ordered.length)slot.lastChild.remove();
 }
 function write(input,value){
   if(input.type==='checkbox')input.checked=value;else input.value=value;
 }
 function val(input){
   return input.type==='checkbox'?input.checked:input.type==='number'?Number(input.value):input.value;
 }
 function select(it){
   selected=it;
   $('spHint').hidden=!!it;$('spDetails').hidden=!it;
   $('spCopyBox').hidden=!it||feed.catalog.length<2;
   $('spEditTitle').textContent=it?.name||'Sponsor details';
   list();if(!it)return;
   for(const [id,key] of Object.entries(fields))write($(id),it[key]);
   for(const key of ['logo','banner']){
     const slot=$(key==='logo'?'spLogoImage':'spBannerImage');slot.replaceChildren();
     if(it[key])slot.append(ui.artwork(season.seasonId,it[key],key,true));else slot.textContent=key==='logo'?'Logo required':'No banner';
   }
   $('spClearBanner').hidden=!it.banner;
   $('spSlide').disabled=!it.home;
   $('spCopy').textContent='Copy '+(it.name||'sponsor')+' to season';
 }
 function valid(){
   if(!doc.auto||!doc.slide){if(!Number.isInteger(doc.seconds)||doc.seconds<3||doc.seconds>20){doc.seconds=5;$('spSeconds').value=5;}}
   if(!Number.isInteger(doc.seconds)||doc.seconds<3||doc.seconds>20){status('Set the slide duration to 3–20 seconds.',true);return false;}
   for(const it of doc.items){
     it.name=it.name.trim();it.description=it.description.trim();it.url=it.url.trim();
     let message='';
     if(!it.name)message='Enter a sponsor name or remove this empty entry.';
     else if(!it.logo)message='Choose a logo for '+it.name+'.';
     else if(!Number.isInteger(it.order)||it.order<1||it.order>999)message='Choose a display order from 1 to 999.';
     else if(it.url&&!ui.safeLink(it.url))message='Enter a valid https:// link for '+it.name+'.';
     if(message){select(it);status(message,true);return false;}
   }
   return true;
 }
 function updateSeason(target,res){for(const key of ['revision','live','draft'])target[key]=res[key];}
 async function save(mode){
   if(busy||!valid())return;
   const count=ui.sorted(doc).length,summary=count+' sponsor'+(count===1?'':'s');
   if(mode==='publish'&&!confirm('Publish '+summary+' for '+season.name+'? This replaces its public list, slideshow settings and proposal. '+(doc.pdf?'The PDF will be downloadable.':'There will be no public PDF.')))return;
   const index=doc.items.indexOf(selected);block(true);status('Saving '+season.name+'…');
   try{
     const res=await request(api,{mode,seasonId:season.seasonId,revision:season.revision,doc});
     updateSeason(season,res);choose(season.seasonId,index);
     if(mode==='publish'){
       try{localStorage.setItem('mbl-sponsors-published',String(Date.now()));}catch{}
       status(season.name+' updated. '+summary+' on the Sponsors page.');
     }else status('Draft saved for '+season.name+'. The public website is unchanged.');
   }catch(e){status(e.message,true);}finally{block(false);}
 }
 async function copy(){
   if(!selected||busy)return;
   if(dirty){status('Save your current draft before copying a partner.',true);return;}
   const target=feed.catalog.find(s=>s.seasonId===$('spTarget').value);
   if(!target||target===season)return;
   const next=cl(target.draft);
   if(next.items.length>=40||next.items.some(it=>it.name.trim().toLowerCase()===selected.name.trim().toLowerCase())){
     status('That season already has this sponsor or has reached 40 entries.',true);return;
   }
   if(!confirm('Copy '+selected.name+' to '+target.name+' as a private draft?'))return;
   next.items.push({...selected,order:Math.min(999,Math.max(0,...next.items.map(it=>it.order))+1),enabled:false});
   block(true);status('Copying sponsor…');
   try{
     const res=await request(api,{mode:'draft',seasonId:target.seasonId,revision:target.revision,doc:next});
     updateSeason(target,res);choose(target.seasonId,next.items.length-1);
     status('Copied to '+target.name+' as a draft. Tick “Include when published” when this sponsorship is confirmed.');
   }catch(e){status(e.message,true);}finally{block(false);}
 }
 function read(blob){
   return new Promise((ok,no)=>{
     const reader=new FileReader();reader.onerror=()=>no(Error('Could not read this file.'));
     reader.onload=()=>ok(reader.result.split(',')[1]);reader.readAsDataURL(blob);
   });
 }
 async function imageFile(file,logo){
   if(file.size>15*1048576||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPG, PNG or WebP up to 15 MB.');
   const pic=new Image(),url=URL.createObjectURL(file);
   try{
     pic.src=url;await pic.decode();
     const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
     let scale=Math.min(1,(logo?1200:1920)/Math.max(pic.naturalWidth,pic.naturalHeight));
     const ext=file.type==='image/jpeg'?'jpg':'png';
     for(let i=0;i<5;i++){
       canvas.width=Math.max(1,Math.round(pic.naturalWidth*scale));canvas.height=Math.max(1,Math.round(pic.naturalHeight*scale));
       ctx.drawImage(pic,0,0,canvas.width,canvas.height);
       const blob=await new Promise(ok=>canvas.toBlob(ok,ext==='png'?'image/png':'image/jpeg',0.9));
       if(blob&&blob.size<=4*1048576)return {ext,content:await read(blob)};
       scale*=0.78;
     }
     throw Error('Try a smaller image.');
   }finally{URL.revokeObjectURL(url);}
 }
 async function upload(input,key){
   const f=input.files[0];input.value='';if(!f||busy)return;
   block(true);status('Preparing '+key+'…');
   try{
     const pdf=key==='pdf';
     if(pdf&&(!/\.pdf$/i.test(f.name)||f.size>8*1048576))throw Error('Choose a PDF up to 8 MB.');
     const asset=pdf?{ext:'pdf',content:await read(f)}:await imageFile(f,key==='logo');
     status('Uploading '+key+' to the private media folder…');
     const res=await request(api+'/upload',{seasonId:season.seasonId,...asset});
     if(pdf){doc.pdf=res.id;settings();}else{selected[key]=res.id;select(selected);}
     change();status('Upload complete. Save a draft or publish to keep this change.');
   }catch(e){status(e.message,true);}finally{block(false);}
 }
 function preview(home){
   const sample=$('spSample'),dialog=$('spDialog');
   if(!dialog.open)dialog.showModal();
   const current={...season,live:{...doc,items:ui.sorted(doc)}};
   const snap={...feed,catalog:feed.catalog.map(s=>s===season?current:s)};
   ui.render(sample,snap,season.seasonId,home,true);
   $('spPreviewHome').setAttribute('aria-pressed',String(home));$('spPreviewPage').setAttribute('aria-pressed',String(!home));
   dialog.scrollTop=0;
 }
 $('spSample').onclick=e=>{
   const a=e.target.closest('a');if(a&&!a.hasAttribute('download')){a.target='_blank';a.rel='noopener noreferrer';}
 };
 $('spPreview').onclick=()=>{if(valid())preview(true);};
 $('spPreviewHome').onclick=()=>preview(true);$('spPreviewPage').onclick=()=>preview(false);
 $('spDismiss').onclick=()=>$('spDialog').close();
 $('spDialog').onclose=()=>{$('spSample')._disposeSponsors?.();$('spSample').replaceChildren();};
 $('spLogo').onchange=e=>upload(e.target,'logo');$('spBanner').onchange=e=>upload(e.target,'banner');$('spPdf').onchange=e=>upload(e.target,'pdf');
 $('spClearPdf').onclick=()=>{doc.pdf='';settings();change();};
 $('spClearBanner').onclick=()=>{selected.banner='';select(selected);change();};
 $('spNew').onclick=()=>{
   if(doc.items.length>=40)return;
   const it={name:'',tier:'Community',order:Math.min(999,Math.max(0,...doc.items.map(i=>i.order))+1),description:'',logo:'',url:'',banner:'',home:true,slide:true,enabled:true};
   doc.items.push(it);select(it);change();$('spName').focus();
 };
 $('spRemove').onclick=()=>{
   if(!confirm('Remove '+(selected.name||'this entry')+' from '+season.name+'? Publish to update the public list.'))return;
   doc.items.splice(doc.items.indexOf(selected),1);select(doc.items[0]);change();
 };
 Object.entries(fields).forEach(([id,key])=>{
   const n=$(id);
   n.oninput=()=>{selected[key]=val(n);change();$('spSlide').disabled=!selected.home;};
   n.onchange=()=>{if(!selected)return;selected[key]=val(n);$('spEditTitle').textContent=selected.name||'Sponsor details';$('spCopy').textContent='Copy '+(selected.name||'sponsor')+' to season';list();};
 });
 Object.entries(options).forEach(([id,key])=>{
   const control=$(id);control.oninput=()=>{doc[key]=val(control);change();settings();};
 });
 $('spSeason').onchange=e=>{if(!leave())e.target.value=season.seasonId;else choose(e.target.value);};
 $('spDraft').onclick=()=>save('draft');$('spPublish').onclick=()=>save('publish');$('spCopy').onclick=copy;
 $('spReload').onclick=reload;
 $('spOpen').onclick=e=>{e.preventDefault();history.replaceState(null,'','#sponsors-admin');show();};
 $('spClose').onclick=()=>{if(!leave())return;panel.hidden=true;feed=doc=season=selected=null;dirty=false;history.replaceState(null,'',location.pathname);$('spOpen').focus();};
 window.addEventListener('mbl:seasons-updated',()=>{if(!panel.hidden&&!busy&&!dirty)reload();});
 window.addEventListener('beforeunload',e=>{if(busy||dirty){e.preventDefault();e.returnValue='';}});
 window.addEventListener('hashchange',()=>{if(location.hash==='#sponsors-admin')show();});
 if(location.hash==='#sponsors-admin')show();
})();
