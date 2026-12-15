'use strict';

const allCards = Array.from(document.querySelectorAll('.card'));
let cards = allCards;
const tablet = matchMedia('(min-width: 691px) and ((max-width: 860px) or (max-aspect-ratio: 1/1))');
const viewer = document.querySelector('#viewer');
const counter = document.querySelector('#counter');
const viewport = document.querySelector('#window');
const large = document.querySelector('#large');
const zoomButton = document.querySelector('#zoom');
let index = 0;
let zoomed = false;

function sizeImage(x = .5, y = .5) {
  const thumb = cards[index].querySelector('img');
  const ratio = Number(thumb.getAttribute('width')) / Number(thumb.getAttribute('height'));
  const fitWidth = Math.min(viewport.clientWidth, viewport.clientHeight * ratio);
  const width = fitWidth * (zoomed ? 2.45 : 1);
  large.style.width = width + 'px';
  large.style.height = width / ratio + 'px';
  viewport.classList.toggle('zoomed', zoomed);
  viewport.scrollLeft = width * x - viewport.clientWidth / 2;
  viewport.scrollTop = width / ratio * y - viewport.clientHeight / 2;
  zoomButton.setAttribute('aria-pressed', String(zoomed));
  zoomButton.setAttribute('aria-label', zoomed ? 'Уменьшить' : 'Увеличить');
}

function toggleZoom(event) {
  const rect = large.getBoundingClientRect();
  zoomed = !zoomed;
  if (event && event.target === large) {
    sizeImage((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
  } else sizeImage();
}

function display(i) {
  index = (i + cards.length) % cards.length;
  const card = cards[index];
  const thumb = card.querySelector('img');
  large.alt = thumb.alt;
  // Keep the selected card visible even on a slow connection.
  large.removeAttribute('src');
  large.src = thumb.src;
  const full = new Image();
  full.onload = () => {
    if (viewer.open && cards[index] === card) large.src = full.src;
  };
  full.onerror = () => {
    if (!viewer.open || cards[index] !== card) return;
    full.onerror = null;
    full.src = card.href + '&retry=1';
  };
  full.src = card.href;
  counter.textContent = (index + 1) + ' / ' + cards.length;
  if (!viewer.open) viewer.showModal();
  zoomed = false;
  sizeImage();
}

function show(i) {
  const opening = !viewer.open;
  display(i);
  const url = new URL(location.href);
  url.searchParams.set('card', cards[index].dataset.card);
  url.hash = '';
  if (opening) history.pushState({ fromGallery: true }, '', url);
  else history.replaceState(history.state, '', url);
}

function syncURL() {
  const id = new URL(location.href).searchParams.get('card');
  const i = cards.findIndex(card => card.dataset.card === id || Number(id) === Number(card.dataset.number));
  if (i >= 0) display(i);
  else if (viewer.open) viewer.close();
}

function dismiss() {
  if (history.state?.fromGallery) {
    history.back();
    return;
  }
  const url = new URL(location.href);
  url.searchParams.delete('card');
  url.hash = '';
  history.replaceState(history.state, '', url);
  viewer.close();
}

if (typeof viewer.showModal === 'function') {
  function updateOrder() {
    const selected = cards[index];
    cards = tablet.matches ? [0, 1, 3, 4, 2, 7, 5, 6, 8, 9].map(i => allCards[i]) : allCards;
    index = cards.indexOf(selected);
    if (viewer.open) counter.textContent = (index + 1) + ' / ' + cards.length;
  }
  updateOrder();
  tablet.addEventListener('change', updateOrder);
  allCards.forEach(card => card.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    show(cards.indexOf(card));
  }));
  window.addEventListener('popstate', syncURL);
  window.addEventListener('resize', () => { if (viewer.open) sizeImage() });
  viewer.querySelector('.previous').addEventListener('click', () => show(index - 1));
  viewer.querySelector('.next').addEventListener('click', () => show(index + 1));
  viewer.querySelector('#close').addEventListener('click', dismiss);
  zoomButton.addEventListener('click', toggleZoom);
  viewer.addEventListener('cancel', event => {
    event.preventDefault();
    dismiss();
  });
  viewer.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      show(index + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });

  // A swipe changes the card only when the whole image is visible.
  let touchStart;
  viewport.addEventListener('touchstart', event => {
    touchStart = !zoomed && event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  viewport.addEventListener('touchcancel', () => { touchStart = null });
  viewport.addEventListener('touchend', event => {
    if (!touchStart || event.touches.length || window.visualViewport?.scale > 1) return;
    const dx = event.changedTouches[0].clientX - touchStart.clientX;
    const dy = event.changedTouches[0].clientY - touchStart.clientY;
    touchStart = null;
    if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.35)) show(index + (dx < 0 ? 1 : -1));
  }, { passive: true });

  let drag, moved = false;
  large.addEventListener('pointerdown', event => {
    moved = false;
    if (!zoomed || event.pointerType !== 'mouse' || event.button !== 0) return;
    large.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop };
  });
  large.addEventListener('pointermove', event => {
    if (!drag) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) > 4) moved = true;
    viewport.scrollTo(drag.left - dx, drag.top - dy);
  });
  large.addEventListener('lostpointercapture', () => { drag = null });
  large.addEventListener('click', event => { if (!moved) toggleZoom(event) });
  viewer.addEventListener('click', event => {
    if (event.target.matches('#frame, #window, .lightbox')) dismiss();
  });
  syncURL();
}
