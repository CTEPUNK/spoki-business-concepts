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

const stage = viewer.querySelector('.lightbox');
const frame = document.querySelector('#frame');
const paper = document.querySelector('#paper');
const shine = paper.querySelector('.shine');
const shadow = frame.querySelector('.shadow');
const flipButton = document.querySelector('#flip');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const front = [0, 0, 0, 1], back = [0, 1, 0, 0];
const magnification = 2.45;
let pose = front, turningBack = false, closing = false;
let width, height, limitX, limitY, panX, panY, animation, drag;
const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

// Unit quaternions let a drag keep turning around screen axes even after a flip.
function rotation(x, y, z = 0) {
  const length = Math.hypot(x, y, z);
  if (!length) return front;
  const half = length * Math.PI / 360, k = Math.sin(half) / length;
  return [x * k, y * k, z * k, Math.cos(half)];
}

function compose([x,y,z,w], [a,b,c,d]) {
  return [
    w*a + x*d + y*c - z*b, w*b - x*c + y*d + z*a,
    w*c + x*b - y*a + z*d, w*d - x*a - y*b - z*c
  ];
}

function blend(from, to, t) {
  const sign = from.reduce((dot, v, i) => dot + v * to[i], 0) < 0 ? -1 : 1;
  return from.map((v, i) => (1 - t) * v + t * sign * to[i]);
}

let flattenPaper;
function render(q) {
  flattenPaper?.();
  const norm = Math.hypot(...q);
  pose = q.map(v => v / norm);
  const [x,y,z,w] = pose;
  const m = new DOMMatrix().rotateAxisAngle(x, y, z, 360 / Math.PI * Math.atan2(Math.hypot(x,y,z), w));
  const {m31:nx, m32:ny, m33:nz} = m;
  const distance = 2.25 * Math.max(width, height);
  // Project all four corners before scaling, including when a phone is turned sideways.
  let extent = 1;
  for (const u of [-width / 2, width / 2]) {
    for (const v of [-height / 2, height / 2]) {
      const depth = (u * m.m13 + v * m.m23) / distance;
      extent = Math.max(extent,
        Math.abs(u * m.m11 + v * m.m21) / limitX + depth,
        Math.abs(u * m.m12 + v * m.m22) / limitY + depth);
    }
  }
  const k = 1 / extent;
  paper.style.transform = `perspective(${distance}px) scale3d(${k},${k},${k}) ${m}`;
  shadow.style.transform = `translate(${nx * 12}px, 14px) matrix(${m.m11*k},${m.m12*k},${m.m21*k},${m.m22*k},0,0)`;
  const tilt = Math.hypot(nx, ny);
  paper.style.setProperty('--shade', .28 * (1 - Math.abs(nz)) + .06 * tilt);
  // The broad reflection travels over the ink. Uncoated stock only gets diffuse light.
  shine.style.transform = `rotate(${21 - ny * 26}deg) translateX(${-34 * nx + 22 * ny}%)`;
  shine.style.opacity = nz <= 0 ? 0 : Math.min(.92, tilt * 2.7) * Math.min(1, nz * 3);
  if (turningBack !== (nz < 0)) {
    turningBack = nz < 0;
    updateLabel();
  }
}

function updateLabel() {
  const action = zoomed ? 'Уменьшить' : 'Увеличить';
  zoomButton.title = action;
  zoomButton.setAttribute('aria-label', action);
  zoomButton.setAttribute('aria-pressed', String(zoomed));
  frame.setAttribute('aria-label', large.alt + (turningBack ? '. Оборот' : '') + '. ' + action);
}

function stopMotion() {
  cancelAnimationFrame(animation);
  frame.style.removeProperty('transform');
  frame.style.removeProperty('opacity');
}

function animate(ms, step, complete) {
  cancelAnimationFrame(animation);
  const start = performance.now();
  function tick(time) {
    const t = reduceMotion.matches ? 1 : Math.min(1, Math.max(0, (time - start) / ms));
    step(t);
    if (t < 1) animation = requestAnimationFrame(tick);
    else complete?.();
  }
  tick(start);
}

function turnTo(target) {
  if (closing) return;
  stopMotion();
  setZoom(false);
  const start = pose;
  animate(430, t => render(blend(start, target, t * t * (3 - 2 * t))));
}

function flip() {
  turnTo(turningBack ? front : back);
}

// The moving copy starts at the visible image bounds, including the gallery's hover enlargement.
function fly(rect, returning) {
  const startTransform = new DOMMatrix(frame.style.transform || undefined);
  const dest = stage.getBoundingClientRect();
  const onScreen = rect.bottom > 0 && rect.top < innerHeight && rect.width > 0;
  const dx = onScreen ? rect.left + rect.width / 2 - dest.left - dest.width / 2 : 0;
  const dy = onScreen ? rect.top + rect.height / 2 - dest.top - dest.height / 2 : 0;
  const scale = onScreen ? rect.width / width : .88;
  const side = dx < 0 ? -1 : 1;
  const start = pose;
  const duration = returning ? 310 : 540;
  if (!reduceMotion.matches && onScreen) {
    const thumb = cards[index].querySelector('img');
    thumb.animate([{opacity:0},{opacity:0,offset:.17},{opacity:1}], {
      duration, direction: returning ? 'reverse' : 'normal'
    });
  }
  animate(duration, t => {
    const u = returning ? 1 - t : t;
    const remaining = (1 - u) ** 3;
    const lift = Math.sin(u * Math.PI) * (1 - u) * 1.6;
    const from = returning ? (1 - t) ** 4 : 0;
    const size = 1 + (scale - 1) * remaining + .022 * Math.sin(u * Math.PI) + (startTransform.a - 1) * from;
    const left = dx * remaining + startTransform.e * from;
    const top = dy * remaining - 12 * lift + startTransform.f * from;
    frame.style.transform = `translate(${left}px,${top}px) scale(${size})`;
    frame.style.opacity = onScreen ? 1 : Math.min(1, u * 3);
    const angle = rotation(-10 * lift, side * 17 * lift, side * 2 * lift);
    render(returning ? compose(angle, blend(start, front, Math.min(1, t * 1.7))) : angle);
  }, () => {
    if (returning) {
      cards[index].classList.remove('lifted');
      viewer.close();
      closing = false;
    }
    frame.style.removeProperty('transform');
    frame.style.removeProperty('opacity');
  });
}

function sizeImage() {
  const thumb = cards[index].querySelector('img');
  const ratio = Number(thumb.getAttribute('width')) / Number(thumb.getAttribute('height'));
  width = Math.min(viewport.clientWidth, viewport.clientHeight * ratio);
  height = width / ratio;
  limitX = Math.min(stage.clientWidth / 2 - 5, viewport.clientWidth / 2 + 24);
  limitY = Math.min(stage.clientHeight / 2 - 5, viewport.clientHeight / 2 + 10);
  frame.style.width = width + 'px';
  frame.style.height = height + 'px';
  render(pose);
  if (zoomed) pan(0, 0);
}

function pan(x, y) {
  const extraX = Math.max(0, (width * magnification - viewport.clientWidth) / 2);
  const extraY = Math.max(0, (height * magnification - viewport.clientHeight) / 2);
  panX = clamp(x, extraX);
  panY = clamp(y, extraY);
  frame.style.transform = `translate(${panX}px, ${panY}px) scale(${magnification})`;
}

function setZoom(value, x = 0, y = 0) {
  flattenPaper?.();
  zoomed = value;
  viewport.classList.toggle('zoomed', value);
  if (value) pan(x, y);
  else frame.style.removeProperty('transform');
  updateLabel();
}

function toggleZoom(event) {
  if (closing) return;
  stopMotion();
  const x = event ? (innerWidth / 2 - event.clientX) * magnification : 0;
  const y = event ? (innerHeight / 2 - event.clientY) * magnification : 0;
  render(turningBack ? back : front);
  setZoom(!zoomed, x, y);
}

function display(i) {
  const opening = !viewer.open || closing;
  closing = false;
  stopDrag();
  stopMotion();
  cards[index].classList.remove('lifted');
  index = (i + cards.length) % cards.length;
  const card = cards[index];
  const thumb = card.querySelector('img');
  const origin = thumb.getBoundingClientRect();
  card.classList.add('lifted');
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
  setZoom(false);
  pose = front;
  sizeImage();
  viewer.classList.add('ready');
  if (opening) fly(origin, false);
}

function show(i) {
  if (closing) return;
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
  else closeViewer();
}

function closeViewer() {
  if (closing || !viewer.open) return;
  closing = true;
  stopDrag();
  cancelAnimationFrame(animation);
  const previousTransform = frame.style.transform;
  setZoom(false);
  frame.style.transform = previousTransform;
  viewer.classList.remove('ready');
  fly(cards[index].querySelector('img').getBoundingClientRect(), true);
}

function dismiss() {
  if (closing) return;
  if (history.state?.fromGallery) {
    history.back();
    return;
  }
  const url = new URL(location.href);
  url.searchParams.delete('card');
  url.hash = '';
  history.replaceState(history.state, '', url);
  closeViewer();
}

function stopDrag() {
  drag = null;
  viewer.classList.remove('turning');
}

// Capture on the fixed stage, so even an edge-on card stays easy to hold.
function grab(event) {
  if (closing || event.button !== 0 || event.target.closest('button, .bar')) return;
  const {clientX:x, clientY:y, pointerId:id} = event;
  if (drag) {
    if (drag.onCard && !zoomed && !drag.second) {
      drag.second = {id, x, y};
      drag.moved = true;
      drag.velocity = null;
      stage.setPointerCapture(id);
    }
    return;
  }
  const onCard = frame.contains(event.target);
  if (onCard && !zoomed) stopMotion();
  drag = {id, x, y, fromX:x, fromY:y, time:event.timeStamp, onCard, moved:false};
  stage.setPointerCapture(id);
}

function move(event) {
  if (!drag || (event.pointerId !== drag.id && event.pointerId !== drag.second?.id)) return;
  const {clientX:x, clientY:y} = event;
  if (!drag.moved && Math.hypot(x - drag.fromX, y - drag.fromY) < 5) return;
  drag.moved = true;
  if (!drag.onCard) return;
  viewer.classList.add('turning');
  if (drag.second) {
    const angle = () => Math.atan2(drag.second.y - drag.y, drag.second.x - drag.x);
    const previous = angle();
    Object.assign(event.pointerId === drag.id ? drag : drag.second, {x, y});
    render(compose(rotation(0, 0, (angle() - previous) * 180 / Math.PI), pose));
    return;
  }
  const dx = x - drag.x, dy = y - drag.y;
  if (zoomed) pan(panX + dx, panY + dy);
  else {
    const gain = 180 / Math.min(580, Math.max(210, Math.min(width,height) * .82));
    const angles = event.shiftKey ? [0, 0, dx * gain] : [-dy * gain, dx * gain, 0];
    render(compose(rotation(...angles), pose));
    const dt = Math.max(12, event.timeStamp - drag.time);
    drag.velocity = angles.map(value => value / dt);
  }
  Object.assign(drag, {x, y, time:event.timeStamp});
}

function release(event) {
  if (!drag) return;
  if (event.pointerId === drag.second?.id) {
    drag.second = null;
    return;
  }
  if (event.pointerId !== drag.id) return;
  const {onCard, moved, fromX, fromY, velocity, time} = drag;
  stopDrag();
  if (event.type !== 'pointerup') return;
  if (!moved) {
    if (onCard) toggleZoom(event);
    else dismiss();
    return;
  }
  if (!onCard) {
    const dx = event.clientX - fromX, dy = event.clientY - fromY;
    if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.35)) show(index + (dx < 0 ? 1 : -1));
    return;
  }
  if (!velocity || zoomed || reduceMotion.matches || event.timeStamp - time > 75) return;
  const coast = Math.min(68, 28 / Math.hypot(...velocity));
  const start = pose;
  animate(220, t => {
    const angles = velocity.map(v => v * coast * (1 - (1 - t) ** 3));
    render(compose(rotation(...angles), start));
  });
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
  window.addEventListener('resize', () => {
    if (viewer.open && !closing) sizeImage();
  });
  viewer.querySelector('.previous').addEventListener('click', () => show(index - 1));
  viewer.querySelector('.next').addEventListener('click', () => show(index + 1));
  viewer.querySelector('#close').addEventListener('click', dismiss);
  zoomButton.addEventListener('click', () => toggleZoom());
  flipButton.addEventListener('click', flip);
  viewer.addEventListener('cancel', event => {
    event.preventDefault();
    dismiss();
  });
  viewer.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key;
    if (key === 'Home') turnTo(front);
    else if (key === 'f' || key === 'а' || (key === ' ' && event.target === frame)) flip();
    else if (key === 'Enter' && event.target === frame) toggleZoom();
    else if (key === '+' || key === '=' || key === '-') {
      if (zoomed === (key === '-')) toggleZoom();
    } else if (key.startsWith('Arrow')) {
      const dx = Number(key === 'ArrowRight') - Number(key === 'ArrowLeft');
      const dy = Number(key === 'ArrowDown') - Number(key === 'ArrowUp');
      if (event.shiftKey) turnTo(compose(rotation(-dy * 25, dx * 25), pose));
      else if (zoomed) pan(panX - dx * 85, panY - dy * 85);
      else if (dx) show(index + dx);
      else turnTo(compose(rotation(-dy * 25, 0), pose));
    } else return;
    event.preventDefault();
  });
  stage.addEventListener('pointerdown', grab);
  stage.addEventListener('pointermove', move);
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('lostpointercapture', release);
  frame.addEventListener('click', event => { if (event.detail === 0) toggleZoom() });
  stage.addEventListener('wheel', event => {
    if (zoomed && !event.ctrlKey) {
      event.preventDefault();
      pan(panX - event.deltaX, panY - event.deltaY);
    }
  }, { passive: false });
  syncURL();
}

// The snowfall belongs to the background. The page and its links stay above it.
function winterBackdrop() {
  const labels = document.querySelectorAll('.studio, h1, .links, footer small, address');
  let labelBounds;
  const markScroll = () => {
    document.documentElement.classList.toggle('scrolled', window.scrollY > 0);
    labelBounds = null;
  };
  markScroll();
  window.addEventListener('scroll', markScroll, { passive: true });

  const canvas = document.querySelector('#snowfall');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  let width, height, flakes = [], clock = 0, last = 0, request;

  // Prepaint a soft edge for nearby flakes once, at a higher resolution.
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 32;
  const brush = sprite.getContext('2d');
  const tuft = brush.createRadialGradient(16, 16, 1, 16, 16, 16);
  tuft.addColorStop(0, '#fff');
  tuft.addColorStop(.42, '#f7fbfff5');
  tuft.addColorStop(.7, '#f4fbff9c');
  tuft.addColorStop(1, '#f4fbff00');
  brush.fillStyle = tuft;
  brush.fillRect(0, 0, 32, 32);

  function draw(elapsed = 0) {
    // Fade out behind the lettering so a passing flake never looks like punctuation.
    labelBounds ??= Array.from(labels, el => el.getBoundingClientRect());
    ctx.clearRect(0, 0, width, height);
    const breeze = 13 * Math.sin(clock * .28);
    for (const f of flakes) {
      f.y = (f.y + elapsed * f.speed / (height + 20)) % 1;
      const x = f.x * (width + 50) - 25 + breeze * f.depth + f.sway * Math.sin(f.phase + clock * f.rate);
      const y = f.y * (height + 20) - 10;
      let opacity = f.opacity;
      for (const r of labelBounds) {
        const distance = Math.max(r.left - x, x - r.right, r.top - y, y - r.bottom);
        if (distance < 10) opacity *= Math.max(.06, distance / 10);
      }
      ctx.globalAlpha = opacity;
      ctx.drawImage(sprite, x - f.r, y - f.r, 2 * f.r, 2 * f.r);
    }
  }

  function step(now) {
    if (now - last >= 1000 / 32) {
      const elapsed = Math.min(65, now - last) / 1000;
      clock += elapsed;
      last = now;
      draw(elapsed);
    }
    request = requestAnimationFrame(step);
  }

  function resume() {
    cancelAnimationFrame(request);
    if (document.hidden || reduceMotion.matches) return;
    last = performance.now();
    request = requestAnimationFrame(step);
  }

  function fitSnow() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    labelBounds = null;
    const count = Math.min(600, Math.round(width * height / (width < 700 ? 1850 : 3400)));
    flakes = Array.from({length: count}, (_, i) => {
      if (flakes[i]) return flakes[i];
      const depth = Math.random();
      return {
        x: Math.random(),
        y: Math.random(),
        r: (.95 + 3.6 * depth ** 2.2) * (width < 700 ? .82 : 1),
        speed: 8 + 15 * depth + 4 * Math.random(),
        opacity: .32 + .46 * depth + .2 * Math.random(),
        sway: 5 + 16 * depth,
        phase: Math.random() * 2 * Math.PI,
        rate: .34 + Math.random() * .42,
        depth
      };
    });
    draw();
  }

  fitSnow();
  resume();
  document.fonts.ready.then(() => { labelBounds = null; draw() });
  window.addEventListener('resize', fitSnow);
  document.addEventListener('visibilitychange', resume);
  reduceMotion.addEventListener('change', resume);
}

winterBackdrop();
