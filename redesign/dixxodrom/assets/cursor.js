(() => {
  'use strict';
  const capable = matchMedia('(hover: hover) and (pointer: fine) and (forced-colors: none)');
  if (!window.PointerEvent) return;
  const minimalMotion = matchMedia('(prefers-reduced-motion: reduce)');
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
    course = 0,
    anchorX = 0,
    anchorY = 0,
    lastPaint = 0,
    steer = 0,
    pressed = false,
    pressX = 0,
    pressY = 0,
    selecting = false,
    frame = 0,
    target = null;
  const clamp = (n, limit) => Math.min(limit, Math.max(-limit, n));
  const shortestTurn = (goal, current) => ((((goal - current + 540) % 360) + 360) % 360) - 180;
  const directionBuffer = 9;
  function updateCourse(nextX, nextY) {
    if (!target) {
      anchorX = nextX;
      anchorY = nextY;
      return;
    }
    const dx = nextX - anchorX,
      dy = nextY - anchorY;
    const travel = Math.hypot(dx, dy);
    if (travel <= directionBuffer) return;
    const bearing = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (Math.abs(shortestTurn(bearing, course)) >= 5) course = bearing;
    anchorX = nextX - (dx * directionBuffer) / travel;
    anchorY = nextY - (dy * directionBuffer) / travel;
  }
  function hide() {
    root.classList.remove('racing-pointer');
    cursor.hidden = true;
    pressed = selecting = false;
    target = null;
    lastPaint = 0;
    cancelAnimationFrame(frame);
    frame = 0;
  }
  function paint(now) {
    frame = 0;
    if (!target) return;
    const choice = target.closest(chooses) || selecting;
    const dt = lastPaint ? Math.min((now - lastPaint) / 1000, 1 / 30) : 1 / 60;
    lastPaint = now;
    const turn = shortestTurn(course, heading);
    if (minimalMotion.matches || Math.abs(turn) < 0.45) heading = course;
    else heading += clamp(turn * (1 - Math.exp(-dt / 0.065)), 790 * dt);
    cursor.dataset.shape = choice ? 'wheel' : 'car';
    cursor.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    cursor.style.setProperty('--angle', (choice ? steer : heading).toFixed(1) + 'deg');
    cursor.hidden = false;
    root.classList.add('racing-pointer');
    if (!choice && Math.abs(shortestTurn(course, heading)) > 0.45) frame = requestAnimationFrame(paint);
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
      steer = Math.abs(dx) > 0.2 ? clamp(steer * 0.76 + clamp(dx, 18) * 3.7, 68) : steer * 0.86;
    }
    updateCourse(event.clientX, event.clientY);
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
