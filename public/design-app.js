(() => {
  'use strict';
  const poster = document.getElementById('posterDialog');
  const open = document.getElementById('open-poster');
  const close = document.getElementById('close-poster');
  if (poster && open && close && typeof poster.showModal === 'function') {
    open.addEventListener('click', event => { event.preventDefault(); poster.showModal(); });
    close.addEventListener('click', () => poster.close());
    poster.addEventListener('click', event => {
      if (event.target !== poster) return;
      const b = poster.getBoundingClientRect();
      if (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom) poster.close();
    });
  }
})();
