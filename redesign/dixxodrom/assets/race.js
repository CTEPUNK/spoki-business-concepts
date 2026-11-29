(() => {
  'use strict';
  const race = document.getElementById('race');
  if (!race) return;
  const $ = (selector) => race.querySelector(selector);
  if (navigator.maxTouchPoints > 0) race.dataset.touch = 'true';
  const line = $('#course-line');
  const length = line.getTotalLength();
  const sampleCount = 900;
  const stride = length / sampleCount;
  const samples = Array.from({ length: sampleCount }, (_, i) => line.getPointAtLength(i * stride));
  const wrap = (n) => ((n % length) + length) % length;
  const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
  const bendAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function point(distance) {
    const scaled = wrap(distance) / stride;
    const i = Math.floor(scaled) % sampleCount,
      t = scaled - Math.floor(scaled);
    const a = samples[i],
      b = samples[(i + 1) % sampleCount];
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }
  function tangent(distance) {
    const a = point(distance - 12),
      b = point(distance + 12);
    return Math.atan2(b.y - a.y, b.x - a.x);
  }
  // The club marks the finish on the inner straight, before the pit lane.
  const finish = samples.reduce(
    (best, p, i) => {
      const error = Math.hypot(p.x - 1888, p.y - 1455);
      return error < best.error ? { error, at: i * stride } : best;
    },
    { error: Infinity, at: 0 },
  ).at;
  const grid = [-192, -40, -114, -267, -342];
  const lanes = [-17, -18, 19, 18, -18];
  const ambientPace = [0.039, 0.036, 0.041, 0.037, 0.04];
  const starts = [0.012, 0.235, 0.442, 0.66, 0.82];
  const cars = [...race.querySelectorAll('.race-kart')].map((el, i) => ({
    el,
    i,
    s: starts[i] * length,
    lane: lanes[i],
    speed: 0,
    yaw: 0,
    approach: null,
  }));
  const player = cars[0];
  // Only the demonstration and the other drivers follow the SVG path.
  // The player's chassis has its own position and heading in map coordinates.
  let chassis = null;
  const roadRadius = 42;
  const topSpeed = length * 0.0315;
  const stage = $('#race-stage'),
    status = $('#race-status'),
    hud = $('#race-hud');
  const instructions = $('#race-instructions'),
    start = $('#race-start'),
    replay = $('#race-replay');
  const result = $('#race-result'),
    wheel = $('#steer-wheel'),
    pedal = $('#race-pedal');
  const controls = $('.drive-controls'),
    live = $('.race-live');
  const demoButton = $('#race-motion');
  const briefing = $('#race-brief'),
    countdown = $('#race-count'),
    guide = $('#race-guide');
  const countingSeconds = 3;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const held = new Set();
  const limit = 90;
  let phase = 'ambient',
    time = 0,
    phaseTime = 0,
    wheelInput = 0;
  let wheelPointer = null,
    pedalPointer = null,
    mouseGas = false,
    visible = false,
    demoPaused = reduced.matches;
  let frame = 0,
    previous = 0;
  const steering = () =>
    clamp(wheelInput + Number(held.has('ArrowRight')) - Number(held.has('ArrowLeft')), -1, 1);
  const gas = () => held.has('Space') || pedalPointer !== null || mouseGas;
  const mode = (value) => {
    phase = value;
    race.dataset.phase = value;
    phaseTime = 0;
  };
  function setStatus(text) {
    const copy = formatClubText(text);
    if (status.textContent !== copy) status.textContent = copy;
  }
  function syncControls() {
    wheel.style.setProperty('--turn', (steering() * 68).toFixed(1) + 'deg');
    pedal.setAttribute('aria-pressed', String(gas()));
  }
  function release() {
    held.clear();
    wheelPointer = pedalPointer = null;
    wheelInput = 0;
    mouseGas = false;
    syncControls();
  }
  function trackPose(car) {
    const center = point(car.s),
      direction = tangent(car.s);
    return {
      x: center.x - Math.sin(direction) * car.lane,
      y: center.y + Math.cos(direction) * car.lane,
      heading: direction + car.yaw,
    };
  }
  function place(car) {
    const pose = car === player && chassis ? chassis : trackPose(car);
    car.el.setAttribute(
      'transform',
      'translate(' +
        pose.x.toFixed(1) +
        ' ' +
        pose.y.toFixed(1) +
        ') rotate(' +
        ((pose.heading * 180) / Math.PI).toFixed(1) +
        ')',
    );
  }
  // Search continuous segments near the last position. Nearby parallel straights
  // cannot advance a checkpoint or count as a finish across the infield.
  function projectToRoad(x, y, previousDistance) {
    const middle = Math.floor(previousDistance / stride);
    let error = Infinity,
      distance = previousDistance,
      lane = 0;
    for (let j = middle - 5; j <= middle + 5; j++) {
      const i = ((j % sampleCount) + sampleCount) % sampleCount;
      const a = samples[i],
        b = samples[(i + 1) % sampleCount];
      const dx = b.x - a.x,
        dy = b.y - a.y;
      const square = dx * dx + dy * dy;
      if (!square) continue;
      const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / square, 0, 1);
      const ex = x - a.x - dx * t,
        ey = y - a.y - dy * t;
      const squaredError = ex * ex + ey * ey;
      if (squaredError < error) {
        error = squaredError;
        distance = (j + t) * stride;
        lane = (dx * ey - dy * ex) / Math.sqrt(square);
      }
    }
    return { distance, lane, inside: error <= roadRadius * roadRadius };
  }
  function showCount(value) {
    if (countdown.textContent !== value) countdown.textContent = value;
  }
  function position() {
    return 1 + cars.slice(1).filter((c) => c.s > player.s).length;
  }
  function clock(value) {
    return Math.floor(value / 60) + ':' + String(Math.floor(value) % 60).padStart(2, '0');
  }
  function scoreboard() {
    const percent = Math.round(clamp(player.s / finish, 0, 1) * 100);
    const text =
      'Место ' + position() + '/5 · ' + percent + '% · ' + clock(Math.max(0, Math.ceil(limit - time)));
    const copy = formatClubText(text);
    if (hud.textContent !== copy) hud.textContent = copy;
  }
  function canRun() {
    if (!visible || document.hidden) return false;
    return phase === 'ambient' || phase === 'result' ? !demoPaused : true;
  }
  function schedule() {
    if (canRun() && !frame) {
      previous = performance.now();
      frame = requestAnimationFrame(tick);
    } else if (!canRun() && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }
  function startRace() {
    if (phase !== 'ambient' && phase !== 'result') return;
    release();
    if (chassis) player.yaw = bendAngle(chassis.heading - tangent(player.s));
    chassis = null;
    for (const c of cars) {
      const distance = wrap(grid[c.i] - c.s);
      c.approach = {
        from: c.s,
        lane: c.lane,
        yaw: c.yaw,
        distance,
        duration: 1.15 + (2.4 * distance) / length,
      };
    }
    briefing.hidden = false;
    guide.hidden = false;
    showCount(formatClubText('На старт'));
    mode('grid');
    time = 0;
    result.hidden = true;
    start.hidden = true;
    demoButton.hidden = true;
    controls.hidden = false;
    live.hidden = false;
    status.hidden = false;
    instructions.hidden = false;
    hud.textContent = formatClubText('Красный карт · 5 пилотов');
    setStatus('Карты едут на старт');
    stage.focus({ preventScroll: true });
    if (stage.getBoundingClientRect().top < 0 || race.getBoundingClientRect().bottom > innerHeight) {
      race.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
    schedule();
  }
  function endRace(reason) {
    if (phase === 'ambient' || phase === 'result') return;
    const rank = position();
    const covered = phase === 'racing' ? Math.round(clamp(player.s / finish, 0, 1) * 100) : 0;
    const title =
      reason === 'finish'
        ? 'Финиш! ' + rank + '-е место из 5'
        : reason === 'timeout'
          ? 'Время заезда вышло'
          : 'Заезд завершён';
    mode('result');
    release();
    result.hidden = false;
    briefing.hidden = true;
    controls.hidden = true;
    live.hidden = true;
    status.hidden = true;
    instructions.hidden = true;
    result.querySelector('h3').textContent = formatClubText(title);
    const recap = result.querySelector('.race-recap');
    recap.textContent =
      reason === 'finish'
        ? 'Ваше время — ' +
          time.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) +
          ' с.'
        : 'Пройдено ' + covered + '% дистанции.';
    recap.textContent = formatClubText(recap.textContent);
    const titleEl = result.querySelector('h3');
    titleEl.focus({ preventScroll: true });
    if (titleEl.getBoundingClientRect().bottom > innerHeight)
      titleEl.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    schedule();
  }
  function approachGrid(dt) {
    phaseTime += dt;
    let arrived = true;
    for (const c of cars) {
      const a = c.approach,
        t = Math.min(1, phaseTime / a.duration);
      const smooth = t * (2 - t);
      c.s = a.from + a.distance * smooth;
      c.lane = a.lane + (lanes[c.i] - a.lane) * smooth;
      c.yaw = a.yaw * (1 - smooth);
      if (t < 1) arrived = false;
    }
    if (arrived) {
      for (const c of cars) {
        c.s = grid[c.i];
        c.lane = lanes[c.i];
        c.speed = 0;
      }
      mode('countdown');
      showCount(String(countingSeconds));
      setStatus('До старта ' + countingSeconds);
    }
  }
  function ambient(dt) {
    for (const c of cars) {
      if (c === player && chassis) continue;
      c.s = wrap(c.s + dt * ambientPace[c.i] * length);
      c.lane += (Math.sin(c.s / 320 + c.i * 1.4) * 16 - c.lane) * Math.min(1, dt * 1.6);
      c.yaw *= Math.max(0, 1 - dt * 4);
    }
  }
  function drive(dt) {
    time += dt;
    for (const c of cars.slice(1)) {
      const target = length * (0.0195 + 0.00105 * c.i + 0.00135 * Math.sin(c.s / 420 + c.i));
      c.speed = Math.min(target, c.speed + length * 0.035 * dt);
      c.s += c.speed * dt;
      const ideal = clamp(lanes[c.i] * 0.65 + Math.sin(c.s / 270 + c.i) * 13, -26, 26);
      c.lane += (ideal - c.lane) * Math.min(1, dt * 2);
    }
    const requested = steering();
    // A short turn-in travel allows taps on the keyboard and a variable wheel
    // on touch. Releasing the wheel retains the current world-space heading.
    chassis.steer += clamp(requested - chassis.steer, -dt * 9, dt * 9);
    const target = gas() ? topSpeed * (1 - 0.3 * Math.abs(chassis.steer)) : 0;
    const rate = target > player.speed ? topSpeed * 1.16 : topSpeed * 1.4;
    player.speed += clamp(target - player.speed, -rate * dt, rate * dt);
    const yawRate = chassis.atBarrier ? 2.45 : Math.min(3.65, player.speed / 59);
    const turn = chassis.steer * yawRate * dt;
    const bearing = chassis.heading + turn * 0.5;
    chassis.heading = bendAngle(chassis.heading + turn);
    if (player.speed > 0) {
      const travel = player.speed * dt;
      const dx = Math.cos(bearing),
        dy = Math.sin(bearing);
      const x = chassis.x + dx * travel,
        y = chassis.y + dy * travel;
      const road = projectToRoad(x, y, player.s);
      const canLeaveBarrier =
        !chassis.atBarrier || projectToRoad(chassis.x + dx * 2, chassis.y + dy * 2, player.s).inside;
      if (road.inside && canLeaveBarrier) {
        chassis.x = x;
        chassis.y = y;
        player.s = road.distance;
        player.lane = road.lane;
        if (chassis.atBarrier) setStatus('Гонка идёт');
        chassis.atBarrier = false;
      } else {
        // Stop at the kerb. Sliding along it would steer the kart for the player.
        player.speed = 0;
        if (!chassis.atBarrier) setStatus('У борта');
        chassis.atBarrier = true;
      }
    }
    if (!briefing.hidden && time >= 0.55) briefing.hidden = true;
    scoreboard();
    if (player.s >= finish) endRace('finish');
    else if (time >= limit) endRace('timeout');
  }
  function tick(now) {
    frame = 0;
    const dt = Math.min(0.1, Math.max(0, (now - previous) / 1000));
    previous = now;
    if (!canRun()) return;
    if (phase === 'grid') approachGrid(dt);
    else if (phase === 'countdown') {
      phaseTime += dt;
      if (phaseTime >= countingSeconds) {
        chassis = { ...trackPose(player), steer: 0, atBarrier: false };
        mode('racing');
        showCount('Старт!');
        guide.hidden = true;
        setStatus('Гонка идёт');
        scoreboard();
      } else {
        const value = String(Math.ceil(countingSeconds - phaseTime));
        showCount(value);
        setStatus('До старта ' + value);
      }
    } else if (phase === 'racing') {
      // Keep control and cornering stable on slower screens.
      const steps = Math.max(1, Math.ceil(dt / 0.025));
      for (let i = 0; i < steps && phase === 'racing'; i++) drive(dt / steps);
    } else ambient(dt);
    cars.forEach(place);
    if (canRun() && !frame) frame = requestAnimationFrame(tick);
  }
  const gameKeys = ['ArrowLeft', 'ArrowRight', 'Space'];
  function driving() {
    return ['grid', 'countdown', 'racing'].includes(phase);
  }
  race.addEventListener('keydown', (event) => {
    if (!driving() || !gameKeys.includes(event.code) || event.altKey || event.ctrlKey || event.metaKey)
      return;
    if (event.target.closest('a,.race-retire')) return;
    event.preventDefault();
    held.add(event.code);
    syncControls();
  });
  window.addEventListener('keyup', (event) => {
    if (held.delete(event.code)) syncControls();
  });
  race.addEventListener('focusout', (event) => {
    if (!race.contains(event.relatedTarget)) release();
  });
  let rimAngle = null;
  function turnAt(event, first = false) {
    const box = wheel.getBoundingClientRect();
    const x = (event.clientX - box.left - box.width / 2) / (box.width / 2);
    const y = (event.clientY - box.top - box.height / 2) / (box.height / 2);
    const angle = Math.atan2(y, x);
    if (first) {
      // Grabbing the upper or lower rim turns like a real wheel. A side press
      // or horizontal drag from the middle works with just a thumb.
      rimAngle = Math.abs(y) > 0.46 ? angle : null;
    }
    if (rimAngle === null) wheelInput = clamp(x / 0.66, -1, 1);
    else if (Math.hypot(x, y) > 0.25) {
      wheelInput = clamp(wheelInput + bendAngle(angle - rimAngle) / 1.2, -1, 1);
      rimAngle = angle;
    }
    syncControls();
  }
  wheel.addEventListener('pointerdown', (event) => {
    if (!driving() || wheelPointer !== null || event.button !== 0) return;
    event.preventDefault();
    wheelPointer = event.pointerId;
    wheel.setPointerCapture(wheelPointer);
    turnAt(event, true);
  });
  wheel.addEventListener('pointermove', (event) => {
    if (event.pointerId === wheelPointer) turnAt(event);
  });
  const center = (event) => {
    if (event.pointerId === wheelPointer) {
      wheelPointer = null;
      wheelInput = 0;
      syncControls();
    }
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    wheel.addEventListener(type, center);
  pedal.addEventListener('pointerdown', (event) => {
    if (!driving() || event.button !== 0) return;
    event.preventDefault();
    if (event.pointerType === 'mouse') mouseGas = !mouseGas;
    else {
      if (pedalPointer !== null) return;
      pedalPointer = event.pointerId;
      pedal.setPointerCapture(pedalPointer);
    }
    syncControls();
  });
  const lift = (event) => {
    if (event.pointerId === pedalPointer) {
      pedalPointer = null;
      syncControls();
    }
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) pedal.addEventListener(type, lift);
  pedal.addEventListener('click', (event) => {
    if (event.detail === 0 && driving()) {
      mouseGas = !mouseGas;
      syncControls();
    }
  });
  start.addEventListener('click', startRace);
  replay.addEventListener('click', startRace);
  $('.race-retire').addEventListener('click', () => endRace('retire'));
  function syncMotion() {
    demoButton.setAttribute(
      'aria-label',
      demoPaused ? 'Возобновить показ гонки' : 'Приостановить показ гонки',
    );
    demoButton.setAttribute('aria-pressed', String(demoPaused));
    schedule();
  }
  demoButton.addEventListener('click', () => {
    demoPaused = !demoPaused;
    syncMotion();
  });
  reduced.addEventListener('change', () => {
    demoPaused = reduced.matches;
    syncMotion();
  });
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (!visible) release();
    schedule();
  }).observe(race);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) release();
    schedule();
  });
  window.addEventListener('blur', release);
  window.addEventListener('pagehide', release);
  cars.forEach(place);
  start.hidden = false;
  demoButton.hidden = false;
  syncMotion();
})();
