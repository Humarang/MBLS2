/* Five original photos and bracket from the first MBL tournament. The links
   still open full-size images without JavaScript or dialog support. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  let photos = Array.from(document.querySelectorAll('.match-photo'));
  const viewer = $('viewer');
  if (!viewer?.showModal || !photos.length) return;
  let current = 0, start = null;
  const show = index => {
    current = (index + photos.length) % photos.length;
    const photo = photos[current];
    $('largePhoto').src = $('originalPhoto').href = photo.href;
    $('largePhoto').alt = photo.querySelector('img').alt;
    $('photoName').textContent = photo.dataset.label;
    $('currentPhoto').textContent = (current + 1) + ' / ' + photos.length;
    if (!viewer.open) viewer.showModal();
  };
  document.addEventListener('click', e => {
    const i=photos.indexOf(e.target.closest('.match-photo'));
    if(i<0)return;
    if (e.ctrlKey || e.shiftKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    show(i);
  });
  $('nextPhoto').onclick = () => show(current + 1);
  $('previousPhoto').onclick = () => show(current - 1);
  $('closePhoto').onclick = () => viewer.close();
  viewer.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    show(current + (e.key === 'ArrowRight' ? 1 : -1));
  });
  viewer.addEventListener('click', e => {
    const b = viewer.getBoundingClientRect();
    if (e.target === viewer && (e.clientX<b.left || e.clientX>b.right || e.clientY<b.top || e.clientY>b.bottom)) viewer.close();
  });
  const image = $('largePhoto');
  image.addEventListener('touchstart', e => {start = e.touches.length === 1 ? e.touches[0] : null;}, {passive:true});
  image.addEventListener('touchend', e => {
    if (!start || e.touches.length) return;
    const dx=e.changedTouches[0].clientX-start.clientX, dy=e.changedTouches[0].clientY-start.clientY;
    start=null;
    if (Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy)*1.4) show(current+(dx<0?1:-1));
  }, {passive:true});
  image.addEventListener('touchcancel', () => {start=null;});
  function linkedImage() {
    const index = photos.findIndex(photo=>location.hash === '#'+photo.id);
    if (index >= 0) {photos[index].focus({preventScroll:true});show(index);}
  }
  window.addEventListener('hashchange', linkedImage);
  viewer.addEventListener('close', () => {
    if (photos.some(photo=>location.hash === '#'+photo.id)) history.replaceState(null,'',location.pathname+location.search);
  });
  window.addEventListener('mbl:album',()=>{
    if(viewer.open)viewer.close();
    photos=Array.from(document.querySelectorAll('.match-photo'));
    linkedImage();
  });
})();
