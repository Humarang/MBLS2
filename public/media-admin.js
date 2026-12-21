/* Organiser-only editor. File transfers finish privately before a draft or a
   dated publication is written. Uploads never use the payment-proof endpoint. */
(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  if(!$('season-media'))return;
  const {node,photoURL,legacy,uid,safeVideo,film}=window.MBLMedia;
  const api='/api/admin/gallery',stage=$('season-media'),season=$('mediaSeason');
  const tabButtons=[...stage.querySelectorAll('[data-tab]')];
  const roles=['Champions','Runners-up','Third place'], urls=new Map();
  const MB=1024*1024;
  let rows=[],selected=null,doc=null,dirty=false,busy=false,stop=false;
  let posterId='',posterDirty=false,posterTab=location.hash==='#studio-poster',activeId='';
  const posterReady=()=>typeof selected?.posterRevision==='string';
  function button(text,click,cls=''){
    const b=node('button',cls,text);b.type='button';b.addEventListener('click',click);return b;
  }
  function status(message,error=false){
    $('studioAlert').hidden=!error;$('studioAlert').textContent=error?message:'';
    $('studioMessage').textContent=message;
    $('studioMessage').classList.toggle('media-error',error);
  }
  async function request(body){
    const opt={cache:'no-store',credentials:'same-origin'};
    if(body){
      opt.method='POST';opt.body=JSON.stringify(body);
      opt.headers={'X-MBL-Admin':'1','Content-Type':'application/json'};
    }
    const res=await fetch(api+(body?.bytes?'/upload':''),opt);
    let data;try{data=await res.json();}catch{throw Error('Sign in again or check the Render deployment.');}
    if(!res.ok){
      const error=Error(data.error||'Could not reach the media service.');
      error.retry=res.status>=500;throw error;
    }
    return data;
  }
  const changed=()=>{dirty=true;$('studioState').textContent=selected.name+' · Unsaved changes';};
  function lock(on){
    busy=on;
    for(const id of ['studioFields','publishMedia','draftMedia','mediaSeason'])$(id).disabled=on||!doc;
    $('studioReload').disabled=on;
    $('unpublishMedia').disabled=on||!selected||(!selected.doc&&(selected.managed||!(selected.seasonId==='1'||selected.legacy?.photos||selected.legacy?.video||selected.legacy?.summary)));
    const canEdit=!on&&posterReady();
    $('publishPoster').disabled=$('draftPoster').disabled=!canEdit||!posterId;
    $('removePoster').disabled=!canEdit||!selected?.posterLive||posterDirty;
    $('posterFile').disabled=!canEdit;
    $('posterCancel').hidden=!posterDirty;
    $('studioTransfer').hidden=true;
  }
  function showTab(name){

    posterTab=name==='poster';
    $('posterActions').hidden=!posterTab;
    $('albumActions').hidden=posterTab;
    $('studioState').hidden=posterTab;
    $('posterState').hidden=!posterTab;
    if(selected){
      if(posterTab){drawPoster();posterStatus();}
      else status(posterDirty?'Save your poster changes in Event Poster before leaving.':'Publishing here updates the gallery, podium and video together. Your poster stays separate.');
    }
    for(const b of tabButtons){
      const active=b.dataset.tab===name;
      b.setAttribute('aria-pressed',String(active));$('studio-'+b.dataset.tab).hidden=!active;
    }
  }
  tabButtons.forEach(b=>b.addEventListener('click',()=>showTab(b.dataset.tab)));
  function image(id,alt=''){
    const img=node('img');img.alt=alt;img.src=urls.get(id)||photoURL(selected.seasonId,id,true);img.loading='lazy';return img;
  }
  const labelPhoto=(p,i)=>(i+1)+'. '+(p.caption||'Gallery photo');
  function fillSeats(){
    for(let i=0;i<3;i++){
      const select=$('photoChoice'+i),preview=$('seatImage'+i);
      const t=doc.teams[i];
      select.replaceChildren(new Option('Choose from gallery',''));
      doc.photos.forEach((p,j)=>select.add(new Option(labelPhoto(p,j),p.id)));
      select.value=t.photo;
      preview.replaceChildren(t.photo?image(t.photo,t.name):node('span','','No photo'));
    }
  }
  function seats(){
    $('podiumInputs').replaceChildren();
    for(const i of [1,0,2]){
      const row=node('div','award-input award-'+(i+1)),t=doc.teams[i];
      const heading=node('div','studio-place');heading.append(node('b','',String(i+1)),node('strong','',roles[i]));
      const frame=node('div','seat-preview');frame.id='seatImage'+i;
      const name=node('input'),label=node('label','studio-field','Team name');
      name.setAttribute('list','medallistNames');name.placeholder='Choose or type a team';name.maxLength=90;name.value=t.name;
      name.setAttribute('aria-label',roles[i]+' team name');
      name.addEventListener('input',()=>{t.name=name.value;});label.append(name);
      const choice=node('select');choice.id='photoChoice'+i;
      choice.setAttribute('aria-label',roles[i]+' photo');
      choice.addEventListener('change',()=>{t.photo=choice.value;changed();fillSeats();});
      const pic=node('label','studio-field','Team photo');pic.append(choice);
      const picker=node('label','quick-photo','Upload a team photo');
      const input=node('input');input.type='file';input.accept='image/jpeg,image/png,image/webp';
      input.setAttribute('aria-label','Upload '+roles[i]+' photo');
      input.addEventListener('change',()=>uploadPhotos([...input.files],i));
      picker.append(input);
      row.append(heading,frame,label,pic,picker);$('podiumInputs').append(row);
    }
    fillSeats();
  }
  function tiles(){
    const box=$('albumTiles');box.replaceChildren();
    $('albumCount').textContent=doc.photos.length+' of 60 photos · The cover appears first. Uploaded team photos also appear in this album.';
    doc.photos.forEach((p,i)=>{
      const tile=node('article','studio-tile'),pic=node('div','tile-pic');
      pic.append(image(p.id,p.caption),node('span','',doc.cover===p.id?'Cover':String(i+1)));
      const caption=node('input');caption.value=p.caption;caption.placeholder='Add a caption';caption.maxLength=140;
      caption.setAttribute('aria-label','Caption for photo '+(i+1));
      caption.addEventListener('input',()=>{p.caption=caption.value;});
      caption.addEventListener('change',fillSeats);
      const controls=node('div','tile-actions');
      const move=to=>{
        if(to<0||to>=doc.photos.length)return;
        doc.photos.splice(to,0,doc.photos.splice(i,1)[0]);
        changed();tiles();fillSeats();
      };
      const left=button('←',()=>move(i-1)),right=button('→',()=>move(i+1));
      left.disabled=!i;right.disabled=i===doc.photos.length-1;left.setAttribute('aria-label','Move photo earlier');right.setAttribute('aria-label','Move photo later');
      const cover=button('Cover',()=>{doc.cover=p.id;changed();tiles();});cover.disabled=doc.cover===p.id;
      const remove=button('Remove',()=>{
        if(!confirm('Remove this photo from the album and any podium place? The Drive original stays in your private folder.'))return;
        doc.photos.splice(i,1);
        if(doc.cover===p.id)doc.cover=doc.photos[0]?.id||'';
        doc.teams.forEach(t=>{if(t.photo===p.id)t.photo='';});
        changed();tiles();fillSeats();
      },'danger-link');
      controls.append(left,right,cover,remove);tile.append(pic,caption,controls);box.append(tile);
    });
  }
  function movie(){
    const box=$('movieStatus'),preview=$('moviePreview');box.replaceChildren();preview.replaceChildren();
    const id=doc.video,uploaded=uid(id);
    $('mediaURL').disabled=uploaded;$('mediaURL').value=uploaded?'':id;
    if(!id){box.append(node('p','studio-note','No video selected.'));return;}
    const label=uploaded?'MP4 attached to '+selected.name:'External video link';
    box.append(node('strong','',label),button('Remove video',()=>{
      doc.video='';changed();movie();
    },'danger-link'));
    if(uploaded&&urls.has(id)){
      const v=node('video');v.controls=true;v.preload='metadata';v.src=urls.get(id);preview.append(v);
    }else if(!uploaded){
      const link=film(id);if(link)preview.append(link);
    }else preview.append(node('p','studio-note','The video is stored in Drive. Check playback in the public gallery after publishing.'));
  }
  function edit(row){
    selected=row;season.value=row.seasonId;
    posterId=row.posterDraft||row.posterLive||'';posterDirty=false;
    doc=JSON.parse(JSON.stringify(row.draft||row.doc||legacy(row)));

    $('studioState').textContent=row.name+' · '+(row.doc?'Published · Editing draft':row.managed?'Unpublished':row.draft?'Draft saved':row.seasonId==='1'?'Original archive':'New collection');
    const names=row.seasonId==='1'?['TPG','Control Alt Defeat','Akkidoz','Team Ikaw lang sapat na','tiil','Lagnat','Zaman Eagles','Double G and Friends','Good Omen','Impromptu Gaming','PPIA Wolves','PPIA WKWKWK']:row.teamNames;
    $('medallistNames').replaceChildren(...[...new Set(names||[])].map(n=>new Option(n,n)));
    for(const [id,k] of Object.entries({showGallery:'gallery',showPodium:'podium',onHome:'home'})){
      $(id).checked=doc[k];$(id).onchange=()=>{doc[k]=$(id).checked;changed();};
    }
    for(const [id,k] of Object.entries({albumSummary:'summary',scoreWinner:'winnerScore',scoreRunner:'runnerScore'})){
      $(id).value=doc[k];$(id).oninput=()=>{doc[k]=$(id).value;};
    }
    seats();tiles();movie();dirty=false;
    status('Save a draft to keep changes private. Publishing updates only this season.');
    if(posterTab)showTab('poster');
    lock(false);
  }
  async function reload(prefer=''){
    if(busy)return;
    lock(true);status('Loading season albums…');
    try{
      const result=await request();activeId=result.activeSeasonId;rows=result.catalog.sort((a,b)=>Number(b.seasonId)-Number(a.seasonId));
      if(!rows.length)throw Error('Save a season in Season Manager before adding an album.');
      season.replaceChildren(...rows.map(x=>new Option(x.name,x.seasonId)));
      edit(rows.find(x=>x.seasonId===(prefer||selected?.seasonId||result.activeSeasonId))||rows[0]);
    }catch(e){if(!doc)$('studioState').textContent='Setup required';status(e.message,true);}
    finally{lock(false);}
  }
  const canSwitch=()=>!(dirty||posterDirty)||confirm('Discard unsaved changes to this season’s media?');
  $('studioReload').onclick=()=>{if(canSwitch())reload();};
  season.onchange=()=>{if(canSwitch())edit(rows.find(r=>r.seasonId===season.value));else season.value=selected.seasonId;};
  window.addEventListener('mbl:seasons-updated',()=>{if(!dirty&&!posterDirty&&!busy)reload($('manageSeasonSelect').value);});
  window.addEventListener('beforeunload',e=>{if(dirty||posterDirty||busy&&doc){e.preventDefault();e.returnValue='';}});
  $('studioFields').addEventListener('input',e=>{if(!posterTab&&e.target.type!=='file')changed();});
  $('mediaURL').oninput=()=>{doc.video=$('mediaURL').value.trim();};
  $('mediaURL').onchange=movie;
  const encode=blob=>new Promise((resolve,reject)=>{
    const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=()=>reject(Error('Could not read the selected file.'));r.readAsDataURL(blob);
  });
  async function optimise(file,poster=false){
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*MB)throw Error('Choose a JPG, PNG or WebP up to 15 MB.');
    const source=await createImageBitmap(file),c=document.createElement('canvas');
    const scale=Math.min(1,(poster?2400:1800)/Math.max(source.width,source.height));
    c.width=Math.max(1,Math.round(source.width*scale));c.height=Math.max(1,Math.round(source.height*scale));
    const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(source,0,0,c.width,c.height);source.close();
    let blob=await new Promise(r=>c.toBlob(r,'image/jpeg',poster ? .93 : .86));
    if(poster&&blob?.size>4*MB)blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.83));
    if(!blob||blob.size>4*MB)throw Error('Choose a smaller image.');return blob;
  }
  function progress(text,value){$('studioProgress').value=value;$('studioMessage').textContent=text;}
  async function transfer(file,kind,label){
    const id=crypto.randomUUID();let offset=0;
    while(offset<file.size){
      if(stop)throw Error('Upload stopped. Completed photos are still available in the editor.');
      progress(label+' · '+Math.floor(100*offset/file.size)+'% uploaded',100*offset/file.size);
      const bytes=await encode(file.slice(offset,offset+4*MB));
      let res;
      for(let attempt=0;attempt<3;attempt++){
        try{res=await request({seasonId:selected.seasonId,kind,id,bytes,offset,size:file.size});break;}
        catch(err){
          if(stop||attempt===2||!(err.retry||err instanceof TypeError))throw err;
          progress('Reconnecting… retrying the current part',100*offset/file.size);
          await new Promise(r=>setTimeout(r,1000*(attempt+1)));
        }
      }
      if(res.id!==id||!Number.isInteger(res.next)||res.next<=offset||res.next>file.size||res.complete!==(res.next===file.size))throw Error('File upload could not be verified. Please try again.');
      offset=res.next;
    }
    urls.set(id,URL.createObjectURL(file));return id;
  }
  async function uploading(task){
    if(busy||!doc)return;
    lock(true);stop=false;$('studioTransfer').hidden=false;status('Preparing upload…');$('studioProgress').value=0;
    try{await task();status('Upload complete. Save a draft or publish your changes.');}
    catch(e){status(e.message||'Upload did not finish.',true);}
    finally{lock(false);$('posterFile').value='';$('mediaPhotos').value='';$('mediaFile').value='';stage.querySelectorAll('.quick-photo input').forEach(e=>e.value='');}
  }
  function posterStatus(){
    if(!posterReady())return status('Update Code.gs and deploy the new Apps Script version to enable posters.',true);
    status('Only the event poster is saved here.'+(dirty?' Other media changes are still unsaved.':' A draft keeps the current public poster unchanged.'));
  }
  function drawPoster(){
    const s=selected,live=s.posterLive,archive=s.seasonId==='1'&&posterId==='original';
    $('posterState').textContent=s.name+' · '+(posterDirty?'Unsaved poster':posterId&&posterId!==live?'Poster draft':'Event poster');
    const day=/^\d{4}-\d{2}-\d{2}$/.test(s.date)?new Intl.DateTimeFormat('en-NZ',{dateStyle:'long'}).format(new Date(s.date+'T12:00:00')):'';
    $('posterDetails').textContent=[s.name,day,s.venueName].filter(Boolean).join(' · ');
    $('posterPublication').textContent=!posterReady()?'Update required':live?(live==='original'?'Original poster published':'Custom poster published'):'No public poster';
    $('posterHelp').textContent=archive?'Season 1 archive only. This original poster predates the venue change.':
      s.seasonId===activeId?'This is the active season. Publishing updates Home, Event and the Gallery.':'This poster appears in the Gallery. It will also appear on Home and Event if this season becomes active.';
    const preview=$('posterPreview'),full=$('posterFull');
    preview.replaceChildren();full.hidden=true;full.removeAttribute('href');
    $('posterChoose').textContent=posterId?'Replace poster':'Upload poster';
    $('posterKind').textContent=posterDirty?'Unsaved':!posterId?'No artwork':posterId===live?'Published':'Saved draft';
    $('posterRevert').hidden=!live||live===posterId||(posterDirty&&live===s.posterDraft);
    $('posterReset').hidden=!s.posterOriginal||posterId==='original'||live==='original';
    if(!posterId){preview.append(node('span','','Choose an image to preview it here.'));return;}
    const pic=node('img');pic.alt=s.name+' event poster preview';
    pic.onload=()=>{if(preview.contains(pic)){full.href=pic.src;full.hidden=false;}};
    pic.onerror=()=>{if(preview.contains(pic))preview.replaceChildren(node('span','','Preview unavailable. Check your connection or replace the image.'));};
    pic.src=posterId==='original'?(s.seasonId==='1'?'assets/mbl-season-1-poster.jpg':'assets/mbl-season-2-poster.png'):
      urls.get(posterId)||photoURL(s.seasonId,posterId,true);
    preview.append(pic);
  }
  function choosePoster(id){
    if(posterDirty&&posterId!==id&&urls.has(posterId)){
      URL.revokeObjectURL(urls.get(posterId));urls.delete(posterId);
    }
    posterId=id;posterDirty=posterId!==selected.posterDraft;
    drawPoster();if(!busy)lock(false);posterStatus();
  }
  $('posterCancel').onclick=()=>choosePoster(selected.posterDraft);
  $('posterReset').onclick=()=>choosePoster('original');
  $('posterRevert').onclick=()=>choosePoster(selected.posterLive);
  function stagePoster(files){
    if(!posterTab||!posterReady()||busy||!files.length)return;
    if(files.length!==1)return status('Choose one poster at a time.',true);
    uploading(async()=>{
      const file=await optimise(files[0],true);
      const id=await transfer(file,'photo','Uploading poster');
      if(stop){URL.revokeObjectURL(urls.get(id));urls.delete(id);throw Error('Stopped. The public poster is unchanged.');}
      choosePoster(id);
    });
  }
  $('posterFile').onchange=e=>stagePoster(e.target.files);
  $('posterDrop').ondragover=e=>e.preventDefault();
  $('posterDrop').ondrop=e=>{e.preventDefault();stagePoster(e.dataTransfer.files);};
  async function savePoster(mode){
    if(busy||!posterTab||!posterReady())return;
    const remove=mode==='posterRemove',draft=mode==='posterDraft',s=selected;
    if(remove){
      if(!s.posterLive||posterDirty||!confirm('Remove the public poster for '+s.name+'? The saved draft and Drive file will stay available.'))return;
    }else if(!posterId)return status('Upload a poster first.',true);
    else if(!draft&&!confirm('Publish the '+s.name+' poster? Visitors can view and download it. Check the date and venue on the image first.'))return;
    lock(true);status('Saving the '+s.name+' poster…');
    try{
      const res=await request({seasonId:s.seasonId,id:posterId,mode,revision:s.posterRevision});
      if(!res.revision||res.revision!==res.posterRevision||res.mode!==mode||res.seasonId!==s.seasonId||
          res.posterDraft!==posterId||res.posterLive!==(remove?'':draft?s.posterLive:posterId))
        throw Error('Could not verify the saved poster. Reload media to check.');
      for(const k of ['posterLive','posterRevision','posterDraft','posterOriginal'])s[k]=res[k];
      posterDirty=false;drawPoster();
      if(!draft)try{localStorage.setItem('mbl-public-update-v4',Date.now()+':'+Math.random());}catch{}
      status((draft?'Poster draft saved. The public version is unchanged.':remove?'Poster removed from the website. Your draft is still available.':s.name+' poster published. Open the Gallery to check the download.')+(dirty?' You still have unsaved album changes.':''));
    }catch(e){status(e.message,true);}
    finally{lock(false);}
  }
  $('publishPoster').onclick=()=>savePoster('posterPublish');
  $('draftPoster').onclick=()=>savePoster('posterDraft');
  $('removePoster').onclick=()=>savePoster('posterRemove');

  function uploadPhotos(files,place=-1){
    if(!files.length||!doc||busy||posterTab)return;
    if(doc.photos.length+files.length>60)return status('The album can hold 60 photos. Remove some or select fewer files.',true);
    uploading(async()=>{
      for(const [i,file] of files.entries()){
        if(stop)throw Error('Upload stopped. Save the completed photos before leaving.');
        const id=await transfer(await optimise(file),'photo','Photo '+(i+1)+' of '+files.length);
        doc.photos.push({id,caption:place<0?'':[doc.teams[place].name,roles[place]].filter(Boolean).join(' · ')});
        if(!doc.cover)doc.cover=id;
        if(place>=0)doc.teams[place].photo=id;
        changed();tiles();fillSeats();
      }
    });
  }
  $('stopUpload').onclick=()=>{stop=true;status('Stopping after the current part…');};
  $('mediaPhotos').onchange=e=>uploadPhotos([...e.target.files]);
  $('dropArea').ondragover=e=>e.preventDefault();
  $('dropArea').ondrop=e=>{e.preventDefault();uploadPhotos([...e.dataTransfer.files]);};
  $('mediaFile').onchange=e=>{
    const file=e.target.files[0];if(!file)return;
    if(doc.video&&!confirm('Replace the video in this draft?')){e.target.value='';return;}
    uploading(async()=>{
      if(file.size>250*MB||file.size<12||!file.name.toLowerCase().endsWith('.mp4')||await file.slice(4,8).text()!=='ftyp')throw Error('Choose a valid MP4 up to 250 MB.');
      doc.video=await transfer(file,'video','Uploading MP4');changed();movie();
    });
  };
  async function save(mode){
    if(!doc||busy||posterTab)return;
    if(doc.video&&!uid(doc.video)&&!safeVideo(doc.video)){showTab('film');return status('Enter a valid HTTPS link or upload an MP4.',true);}
    if(mode==='publish'){
      if(!doc.gallery&&!doc.podium)return status('Enable the gallery or podium before publishing.',true);
      if(doc.gallery&&!doc.photos.length&&!doc.summary.trim()&&!doc.video){showTab('album');return status('Add a photo, summary or video before publishing.',true);}
      if(doc.podium){
        if(doc.teams.some(t=>!t.name.trim()||!t.photo)||new Set(doc.teams.map(t=>t.name.trim().toLowerCase())).size!==3||new Set(doc.teams.map(t=>t.photo)).size!==3){
          showTab('honours');return status('Choose three different teams with three separate photos.',true);
        }
        if(!/^\d{1,2}$/.test(doc.winnerScore)||!/^\d{1,2}$/.test(doc.runnerScore)||+doc.winnerScore<=+doc.runnerScore){
          showTab('honours');return status('Enter both final scores. The champion must be ahead.',true);
        }
      }
      if(!confirm('Publish '+selected.name+' to the public website?'+(doc.gallery&&uid(doc.video)?' Anyone with the Drive link will be able to watch this MP4.':'')+' Only publish photos and footage cleared for sharing.'))return;
    }
    if(mode==='unpublish'&&!confirm('Hide the '+selected.name+' collection and revoke its uploaded video link? Your poster, draft and files will be kept.'))return;
    lock(true);status('Saving '+selected.name+'…');
    try{
      const res=await request({mode,doc,seasonId:selected.seasonId,revision:selected.revision||''});
      if(!res.revision||res.mode!==mode||res.seasonId!==selected.seasonId)throw Error('Save not verified. Reload to check this album.');
      selected.revision=res.revision;selected.draft=JSON.parse(JSON.stringify(doc));dirty=false;
      if(mode!=='save'){
        selected.managed=true;selected.doc=mode==='publish'?selected.draft:null;
        try{localStorage.setItem('mbl-public-update-v4',Date.now()+':'+Math.random());}catch{}
      }
      const label=mode==='save'?'Draft saved':mode==='publish'?'Published':'Unpublished';
      $('studioState').textContent=selected.name+' · '+label;
      status(mode==='save'?'Draft saved. The public version is unchanged.':mode==='publish'?'Published. Check the gallery and results. Drive can take time to process videos.':'Collection hidden. Your draft is saved.');
    }catch(e){status(e.message,true);}
    finally{lock(false);}
  }
  $('draftMedia').onclick=()=>save('save');$('publishMedia').onclick=()=>save('publish');$('unpublishMedia').onclick=()=>save('unpublish');
  if(posterTab){
    showTab('poster');
    requestAnimationFrame(()=>stage.scrollIntoView({block:'start'}));
  }
  function jumpToMedia(){
    if(location.hash==='#studio-poster')showTab('poster');
    else if(location.hash==='#season-media')showTab('album');
    else return;
    stage.scrollIntoView({block:'start'});
  }
  window.addEventListener('hashchange',jumpToMedia);
  document.querySelectorAll('a[href="#studio-poster"],a[href="#season-media"]').forEach(a=>{
    a.addEventListener('click',event=>{
      if(a.hash===location.hash){event.preventDefault();jumpToMedia();}
    });
  });
  reload();
})();
