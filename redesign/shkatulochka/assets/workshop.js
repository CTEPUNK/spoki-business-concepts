(() => {
  'use strict';
  const root = document.documentElement;
  const fine = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const header = document.querySelector('.masthead');
  new ResizeObserver(() => {
    root.style.setProperty('--mast-height', header.offsetHeight + 'px');
  }).observe(header);

  let drag = null;
  function stopDrag() {
    drag = null;
    root.removeAttribute('data-text-drag');
  }
  document.addEventListener('pointerdown', event => {
    stopDrag();
    if (event.pointerType === 'mouse' && fine.matches && event.button === 0) {
      drag = {id:event.pointerId, x:event.clientX, y:event.clientY, moved:false};
    }
  }, {capture:true, passive:true});
  function markSelection() {
    if (!drag?.moved) return;
    const field = document.activeElement;
    const fieldSelection = (field instanceof HTMLTextAreaElement ||
      (field instanceof HTMLInputElement && ['text','search','url','tel','email'].includes(field.type)))
      && field.selectionStart !== field.selectionEnd;
    if (fieldSelection || !window.getSelection()?.isCollapsed) root.setAttribute('data-text-drag', '');
  }
  document.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    if (!event.buttons) { stopDrag(); return; }
    if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 2) drag.moved = true;
    markSelection();
  }, {passive:true});
  document.addEventListener('selectionchange', markSelection);
  document.addEventListener('select', markSelection, true);
  window.addEventListener('pointerup', stopDrag, true);
  window.addEventListener('pointercancel', stopDrag, true);
  window.addEventListener('blur', stopDrag);
  window.addEventListener('pagehide', stopDrag);

  const hero = document.querySelector('.hero');
  const process = document.querySelector('.wool-process');
  if (!hero && !process) return;

  const active = new Set();
  let queued = false;
  const clamp = value => Math.max(0, Math.min(1,value));
  function frame() {
    queued = false;
    if (active.has(hero)) {
      const rect = hero.getBoundingClientRect();
      const travel = reduced.matches ? 0 : clamp((header.offsetHeight - rect.top) / rect.height);
      hero.style.setProperty('--wool-travel', travel.toFixed(3));
    }
    if (active.has(process)) {
      const rect = process.getBoundingClientRect();
      const progress = reduced.matches ? 1 : clamp((innerHeight - rect.top) / (rect.height + innerHeight * .12));
      process.style.setProperty('--process-progress', progress.toFixed(3));
    }
  }
  function requestFrame() {
    if (!queued && active.size) { queued = true; requestAnimationFrame(frame); }
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) active.add(entry.target);
      else active.delete(entry.target);
    }
    requestFrame();
  }, {rootMargin:'6% 0px'});
  for (const section of [hero,process]) if (section) observer.observe(section);
  window.addEventListener('scroll', requestFrame, {passive:true});
  window.addEventListener('resize', requestFrame, {passive:true});
  reduced.addEventListener('change', requestFrame);
})();
