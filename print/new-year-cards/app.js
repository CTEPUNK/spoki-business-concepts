'use strict';

const allCards = Array.from(document.querySelectorAll('.card'));
const cards = allCards;
const viewer = document.querySelector('#viewer');
const counter = document.querySelector('#counter');
const viewport = document.querySelector('#window');
let large = null, pending = null, slotTilt = null;
let scrollPolicy, slotMotion, slotTime;
let index = 0;
let restingSide;

const stage = viewer.querySelector('.lightbox');
const frame = document.querySelector('#frame');
const holder = frame.querySelector('.holder');
const paper = document.querySelector('#paper');
const shine = paper.querySelector('.shine');
const shadow = frame.querySelector('.shadow');
const flipButton = document.querySelector('#flip');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const front = [0, 0, 0, 1], back = [0, 1, 0, 0];
let pose = front, turningBack = false, closing = false;
let width, height, limitX, limitY, animation, drag;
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

const poems = {
  '01a-tree': ['Фёдор Тютчев', `Чародейкою Зимою
Околдован, лес стоит —
И под снежной бахромою,
Неподвижною, немою,
Чудной жизнью он блестит.`],
  '03-hearth': ['Александр Пушкин', `Вся комната янтарным блеском
Озарена. Весёлым треском
Трещит затопленная печь.`],
  '06-window': ['Иван Суриков', `Вот моя деревня:
Вот мой дом родной;
Вот качусь я в санках
По горе крутой…`],
  '07-pond': ['Александр Пушкин', `Опрятней модного паркета
Блистает речка, льдом одета.
Мальчишек радостный народ
Коньками звучно режет лёд…`]
};
const verse = paper.querySelector('.verse');
const storeMark = paper.querySelector('.shop-mark');
function typeset(card, box = verse) {
  const poem = poems[card.dataset.card];
  box.hidden = !poem;
  box.querySelector('p').textContent = poem?.[1] || '';
  box.querySelector('cite').textContent = poem?.[0] || '';
}

function updateLabel() {
  const side = turningBack ? 'Оборот' : 'Лицевая сторона';
  const description = [large.alt, side];
  if (turningBack) {
    if (!verse.hidden) description.push(verse.querySelector('p').textContent, verse.querySelector('cite').textContent);
    if (storeMark) description.push(storeMark.alt);
  }
  frame.setAttribute('aria-label', description.concat('Перевернуть').join('. '));
}

function stopMotion() {
  cancelAnimationFrame(animation);
  stopFlight();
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
  const start = pose;
  animate(430, t => render(blend(start, target, t * t * (3 - 2 * t))));
}

function flip() {
  if (pending !== null || closing) return;
  restingSide = restingSide === back ? front : back;
  turnTo(restingSide);
}

// A single image travels between its fixed-size link and the front of the sheet.
// Only the tiny prints used in the ribbon sequence are needed on first paint.
const prints = cards.map(card => {
  const image = card.querySelector('img');
  const small = image.src;
  image.draggable = false;
  image.addEventListener('error', () => {
    if (image.src === card.href) image.src = image.dataset.grid;
    else if (image.getAttribute('src') === image.dataset.grid) image.src = small;
  });
  return image;
});

function loadGallery() {
  function sharpen(card) {
    const image = prints[cards.indexOf(card)];
    if (image !== large && image.src !== card.href) image.src = image.dataset.grid;
  }
  if (!('IntersectionObserver' in window)) return cards.forEach(sharpen);
  const nearby = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      sharpen(entry.target);
      nearby.unobserve(entry.target);
    }
  }, {rootMargin: '150px 0px'});
  cards.forEach(card => nearby.observe(card));
}
if (document.documentElement.classList.contains('wrapped')) {
  document.addEventListener('unwrapping', loadGallery, {once:true});
} else loadGallery();

function returnPrint() {
  if (!large) return;
  flattenPaper?.();
  large.removeAttribute('id');
  cards[index].append(large);
  const drift = large.getAnimations().find(a => a.animationName === 'afloat');
  if (drift && slotTime != null) drift.currentTime = slotTime;
  large = null;
}

// Apply the print's tilt in the larger coordinate space of the viewer.
function flightTarget() {
  const card = cards[index];
  const rect = card.getBoundingClientRect();
  const center = stage.getBoundingClientRect();
  const ratio = parseFloat(getComputedStyle(card).width) / width;
  const tilt = new DOMMatrix().scale(1/ratio,1/ratio,1/ratio).multiply(slotMotion).scale(ratio,ratio,ratio);
  return {
    x: rect.x + rect.width/2 - center.x - center.width/2,
    y: rect.y + rect.height/2 - center.y - center.height/2,
    scale: rect.width / width, tilt
  };
}

function stopFlight() {
  slotTilt?.cancel();
  slotTilt = null;
  frame.classList.remove('flying');
  frame.style.removeProperty('transform');
}

function fly(returning, complete, duration) {
  const start = pose;
  const initial = new DOMMatrix(frame.style.transform || undefined);
  const startTilt = getComputedStyle(holder).transform;
  stopFlight();
  if (reduceMotion.matches) {
    render(front);
    complete?.();
    return;
  }
  frame.classList.add('flying');
  const end = flightTarget();
  const side = end.x < 0 ? -1 : 1;
  slotTilt = holder.animate([{transform: startTilt}, {transform: end.tilt.toString()}],
    {duration:1000,fill:'both'});
  slotTilt.pause();
  animate(duration, t => {
    const u = returning ? 1 - t : t;
    const nearSlot = (1 - u) ** 3;
    const lift = Math.sin(u * Math.PI) * (1 - u) * 1.6;
    const from = returning ? (1 - t) ** 4 : 0;
    const size = 1 + (end.scale - 1) * nearSlot + .022 * Math.sin(u * Math.PI) + (initial.a - 1) * from;
    const left = end.x * nearSlot + initial.e * from;
    const top = end.y * nearSlot - 12 * lift + initial.f * from;
    frame.style.transform = `translate(${left}px,${top}px) scale(${size})`;
    slotTilt.currentTime = nearSlot * 1000;
    const angle = rotation(-10 * lift, side * 17 * lift, side * 2 * lift);
    render(returning ? compose(angle, blend(start, front, Math.min(1, t * 1.7))) : angle);
  }, () => {
    stopFlight();
    complete?.();
  });
}

function sizeImage() {
  const ratio = Number(large.getAttribute('width')) / Number(large.getAttribute('height'));
  width = Math.min(viewport.clientWidth, viewport.clientHeight * ratio);
  height = width / ratio;
  limitX = Math.min(stage.clientWidth / 2 - 5, viewport.clientWidth / 2 + 24);
  limitY = Math.min(stage.clientHeight / 2 - 5, viewport.clientHeight / 2 + 10);
  frame.style.width = width + 'px';
  frame.style.height = height + 'px';
  render(pose);
}

function display(i) {
  const opening = !viewer.open;
  closing = false;
  pending = null;
  stopDrag();
  stopMotion();
  returnPrint();
  index = (i + cards.length) % cards.length;
  const card = cards[index];
  const slot = card.getBoundingClientRect();
  const margin = opening ? 0 : Math.min(slot.height * .6, innerHeight * .4);
  const hiddenTop = opening ? 0 : document.querySelector('header').getBoundingClientRect().bottom;
  if (slot.bottom <= hiddenTop + margin || slot.top >= innerHeight - margin) {
    card.scrollIntoView({block:'center',behavior:'instant'});
  }
  large = prints[index];
  const tilt = getComputedStyle(large).transform;
  slotMotion = new DOMMatrix(tilt === 'none' ? undefined : tilt);
  slotTime = large.getAnimations().find(a => a.animationName === 'afloat')?.currentTime;
  large.id = 'large';
  shine.before(large);
  // Browsers retain the previous decoded image until the larger source is ready.
  if (large.src !== card.href) large.src = card.href;
  typeset(card);
  counter.textContent = (index + 1) + ' / ' + cards.length;
  if (opening) {
    if (innerWidth > document.documentElement.clientWidth) document.documentElement.style.scrollbarGutter = 'stable';
    viewer.showModal();
  }
  restingSide = pose = front;
  updateLabel();
  sizeImage();
  viewer.classList.add('ready');
  fly(false, null, opening ? 510 : 280);
}

function show(i) {
  if (closing) return;
  const opening = !viewer.open;
  const next = (i + cards.length) % cards.length;
  const url = new URL(location.href);
  url.searchParams.set('card', cards[next].dataset.card);
  url.hash = '';
  if (opening) {
    // A previous visit to #contact or #top must not scroll the slot away on Back.
    if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
    scrollPolicy = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    history.pushState({ fromGallery: true }, '', url);
    display(next);
  } else {
    history.replaceState(history.state, '', url);
    const moving = pending !== null;
    pending = next;
    if (!moving) {
      stopDrag();
      fly(true, () => display(pending), 230);
    }
  }
}

function stepCard(direction) {
  show((pending ?? index) + direction);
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
  viewer.classList.remove('ready');
  pending = null;
  fly(true, () => {
    returnPrint();
    viewer.close();
    cards[index].focus({preventScroll:true});
    if (scrollPolicy) history.scrollRestoration = scrollPolicy;
    document.documentElement.style.removeProperty('scrollbar-gutter');
    closing = false;
  }, 355);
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
  if (closing || pending !== null || event.button !== 0 || event.target.closest('button, .bar')) return;
  const {clientX:x, clientY:y, pointerId:id} = event;
  if (drag) {
    if (drag.onCard && !drag.second) {
      drag.second = {id, x, y};
      drag.moved = true;
      stage.setPointerCapture(id);
    }
    return;
  }
  const onCard = frame.contains(event.target);
  if (onCard) stopMotion();
  drag = {id, x, y, fromX:x, fromY:y, onCard, moved:false};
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
  const gain = 180 / Math.min(580, Math.max(210, Math.min(width,height) * .82));
  const angles = event.shiftKey ? [0, 0, dx * gain] : [-dy * gain, dx * gain, 0];
  render(compose(rotation(...angles), pose));
  Object.assign(drag, {x, y});
}

function release(event) {
  if (!drag) return;
  if (event.pointerId === drag.second?.id) {
    drag.second = null;
    return;
  }
  if (event.pointerId !== drag.id) return;
  if (drag.second && event.type === 'pointerup') {
    Object.assign(drag,drag.second);
    drag.second = null;
    return;
  }
  const {onCard, moved, fromX, fromY} = drag;
  stopDrag();
  if (onCard) {
    if (moved || event.type !== 'pointerup') turnTo(restingSide);
    else flip();
    return;
  }
  if (event.type !== 'pointerup') return;
  if (!moved) return dismiss();
  const dx = event.clientX - fromX, dy = event.clientY - fromY;
  if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.35)) stepCard(dx < 0 ? 1 : -1);
}

if (typeof viewer.showModal === 'function') {
  allCards.forEach(card => card.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    show(cards.indexOf(card));
  }));
  window.addEventListener('popstate', syncURL);
  window.addEventListener('resize', () => {
    if (viewer.open && !closing) sizeImage();
  });
  viewer.querySelector('.previous').addEventListener('click', () => stepCard(-1));
  viewer.querySelector('.next').addEventListener('click', () => stepCard(1));
  viewer.querySelector('#close').addEventListener('click', dismiss);
  flipButton.addEventListener('click', flip);
  viewer.addEventListener('cancel', event => {
    event.preventDefault();
    dismiss();
  });
  viewer.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key;
    if (closing || (pending !== null && !['ArrowLeft','ArrowRight'].includes(key))) return;
    if (key === 'Home') turnTo(restingSide = front);
    else if (key === 'f' || key === 'а' || ((key === ' ' || key === 'Enter') && event.target === frame)) flip();
    else if (key.startsWith('Arrow')) {
      const dx = Number(key === 'ArrowRight') - Number(key === 'ArrowLeft');
      const dy = Number(key === 'ArrowDown') - Number(key === 'ArrowUp');
      if (event.shiftKey) turnTo(compose(rotation(-dy * 25, dx * 25), pose));
      else if (dx) stepCard(dx);
      else turnTo(compose(rotation(-dy * 25, 0), pose));
    } else return;
    event.preventDefault();
  });
  stage.addEventListener('pointerdown', grab);
  stage.addEventListener('pointermove', move);
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('lostpointercapture', release);
  frame.addEventListener('click', event => { if (event.detail === 0) flip() });
  syncURL();
}

// The snowfall belongs to the background. The page and its links stay above it.
function winterBackdrop() {
  const labels = document.querySelectorAll('.studio, h1, .links, footer small, address');
  let labelBounds;
  const markScroll = () => {
    document.documentElement.classList.toggle('scrolled', window.scrollY > 0);
    document.documentElement.classList.toggle('show-top', window.scrollY > Math.min(innerHeight * .35, 240));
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
