(() => {
  'use strict';
  const capable = matchMedia('(hover: hover) and (pointer: fine) and (forced-colors: none)');
  if (!window.PointerEvent) return;
  const root = document.documentElement;
  const cursor = document.createElement('div');
  cursor.className = 'race-pointer';
  cursor.setAttribute('aria-hidden', 'true');
  cursor.hidden = true;
  cursor.innerHTML =
    '<svg class="cursor-car" viewBox="0 0 52 34"><use href="assets/racing-marks.svg#formula"/></svg><svg class="cursor-wheel" viewBox="0 0 64 64"><use href="assets/racing-marks.svg#wheel"/></svg><i class="hotspot"></i>';
  document.body.append(cursor);
  const chooses = 'a,button,input,textarea,select,summary,label,[role=button],[contenteditable=true]';
  let x = 0,
    y = 0,
    heading = 0,
    steer = 0,
    pressed = false,
    pressX = 0,
    pressY = 0,
    selecting = false,
    frame = 0,
    target = null;
  const clamp = (n, limit) => Math.min(limit, Math.max(-limit, n));
  function hide() {
    root.classList.remove('racing-pointer');
    cursor.hidden = true;
    pressed = selecting = false;
    target = null;
    cancelAnimationFrame(frame);
    frame = 0;
  }
  function paint() {
    frame = 0;
    if (!target) return;
    const choice = target.closest(chooses) || selecting;
    cursor.dataset.shape = choice ? 'wheel' : 'car';
    cursor.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    cursor.style.setProperty('--angle', (choice ? steer : heading).toFixed(1) + 'deg');
    cursor.hidden = false;
    root.classList.add('racing-pointer');
  }
  function pointer(event) {
    if (
      event.pointerType !== 'mouse' ||
      !capable.matches ||
      !(event.target instanceof Element) ||
      event.target.closest('iframe')
    ) {
      hide();
      return;
    }
    const dx = event.clientX - x,
      dy = event.clientY - y;
    if (target && Math.hypot(dx, dy) > 0.45) {
      heading = (Math.atan2(dy, dx) * 180) / Math.PI;
      steer = Math.abs(dx) > 0.2 ? clamp(steer * 0.76 + clamp(dx, 18) * 3.7, 68) : steer * 0.86;
    }
    x = event.clientX;
    y = event.clientY;
    target = event.target;
    if (event.type === 'pointerdown' && event.button === 0) {
      pressX = x;
      pressY = y;
      pressed = true;
    }
    if (event.type === 'pointerup' || (pressed && !(event.buttons & 1))) pressed = selecting = false;
    if (pressed && !target.closest(chooses) && Math.hypot(x - pressX, y - pressY) > 2) {
      selecting = !getSelection()?.isCollapsed;
      if (selecting && Math.abs(dx) > 0.2) steer = clamp(Math.sign(dx) * (22 + Math.abs(dx) * 4), 70);
    }
    if (!frame) frame = requestAnimationFrame(paint);
  }
  for (const type of ['pointerover', 'pointermove', 'pointerdown', 'pointerup']) {
    document.addEventListener(type, pointer, { passive: true, capture: true });
  }
  document.addEventListener('selectionchange', () => {
    if (pressed && !getSelection()?.isCollapsed) {
      selecting = true;
      if (!frame) frame = requestAnimationFrame(paint);
    }
  });
  document.addEventListener('pointerout', (event) => {
    if (!event.relatedTarget) hide();
  });
  document.addEventListener('pointercancel', hide);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hide();
  });
  window.addEventListener('blur', hide);
  window.addEventListener('pagehide', hide);
  capable.addEventListener('change', hide);
})();
