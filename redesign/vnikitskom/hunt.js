(() => {
  'use strict';
  const root = document.querySelector('.hunt');
  if (!root) return;
  const find = (selector) => root.querySelector(selector);
  const board = find('.hunt-board'), photo = board.querySelector('img'), aim = find('.hunt-aim');
  const clues = find('.hunt-clues'), marks = find('.hunt-marks'), level = find('#hunt-level');
  const message = find('.hunt-message'), count = find('#hunt-count');
  const lens = window.Nik.lens;
  const touch = matchMedia('(hover: none) and (pointer: coarse)');
  const help = find('#hunt-help');

  function instructions() {
    help.textContent = touch.matches
      ? 'Найдите три фрагмента на гравюре. Ведите пальцем по снимку и отпустите его над найденной деталью.'
      : 'Найдите на гравюре три фрагмента из подборки. Наведите лупу и нажмите на совпадение.';
  }
  instructions();
  touch.addEventListener('change', instructions);

  window.Nik.get('hunt-details.json').then((art) => {
    let deck = [], round = [], roundNumber = 0, selected = 0, timer = 0;
    let point = { u: 0.5, v: 0.5 };
    let finger = null;
    const found = new Set();
    const questionLink = find('.hunt-question');
    const generalQuestion = questionLink.href;
    const range = (n) => Math.max(0, Math.min(1, n));
    const shuffled = (items) => {
      const a = [...items];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };

    function renderChoices() {
      [...clues.children].forEach((button, i) => {
        const done = found.has(i);
        button.classList.toggle('is-found', done);
        button.setAttribute('aria-pressed', String(!done && i === selected));
        button.setAttribute('aria-label', 'Фрагмент ' + (i + 1) + '. ' + round[i].label + (done ? '. Найден' : ''));
        button.querySelector('.clue-caption').textContent = done ? 'Найдено' : 'Фрагмент ' + (i + 1);
      });
      count.textContent = 'Найдено ' + found.size + ' из ' + round.length;
    }

    function createClue(item, i) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'hunt-clue';
      button.dataset.detail = item.id;
      const crop = document.createElement('span'), fragment = document.createElement('span');
      crop.className = 'clue-crop';
      fragment.className = 'clue-fragment';
      crop.setAttribute('aria-hidden', 'true');
      const x = (item.x - item.size / 2) / (art.width - item.size) * 100;
      const y = (item.y - item.size / 2) / (art.height - item.size) * 100;
      fragment.style.backgroundImage = 'url("' + art.image + '")';
      fragment.style.backgroundSize = (art.width / item.size * 100) + '% ' + (art.height / item.size * 100) + '%';
      fragment.style.backgroundPosition = x + '% ' + y + '%';
      const variant = (roundNumber + i) % 3;
      if (level.value === 'medium') {
        fragment.style.filter = ['grayscale(1)', 'sepia(.85) contrast(.86)', 'saturate(.35) contrast(1.16)'][variant];
        fragment.style.transform = 'scale(1.12) rotate(' + [-5, 0, 6][variant] + 'deg)';
      } else if (level.value === 'hard') {
        fragment.style.filter = ['sepia(.8) contrast(.8)', 'grayscale(1) contrast(1.2)', 'saturate(.5) blur(.3px)'][variant];
        fragment.style.transform = ['rotate(90deg)', 'scaleX(-1)', 'rotate(180deg) scaleX(-1)'][variant];
      }
      crop.append(fragment);
      const caption = document.createElement('span');
      caption.className = 'clue-caption';
      button.append(crop, caption);
      button.addEventListener('click', () => {
        if (found.has(i)) { message.textContent = item.label + ' — уже найдено.'; return; }
        selected = i;
        message.textContent = 'Ищите на гравюре: ' + item.label.toLocaleLowerCase('ru') + '.';
        renderChoices();
      });
      return button;
    }

    function nextRound(completed = false) {
      clearTimeout(timer);
      if (deck.length < 3) {
        const previous = new Set(round.map((item) => item.id));
        deck = shuffled(art.details.filter((item) => !previous.has(item.id)))
          .concat(shuffled(art.details.filter((item) => previous.has(item.id))));
      }
      round = deck.splice(0, 3);
      roundNumber++;
      selected = 0;
      found.clear();
      marks.replaceChildren();
      questionLink.href = generalQuestion;
      clues.replaceChildren(...round.map(createClue));
      find('#hunt-round').textContent = 'Раунд ' + roundNumber;
      message.textContent = completed ? 'Предыдущий раунд пройден. На гравюре спрятаны три новые детали.' : '';
      renderChoices();
    }

    function inspect(u, v, r = photo.getBoundingClientRect(), pointerType = 'keyboard') {
      point = { u: range(u), v: range(v) };
      aim.hidden = false;
      aim.style.left = point.u * 100 + '%';
      aim.style.top = point.v * 100 + '%';
      lens.show(photo, point.u, point.v, r.left + r.width * point.u, r.top + r.height * point.v, r.width, r.height, pointerType);
    }
    function inspectEvent(e) {
      const r = photo.getBoundingClientRect();
      inspect((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, r, e.pointerType);
    }
    function finishInspect() { aim.hidden = true; lens.hide(); }
    function choose() {
      if (found.size === round.length) return;
      const x = point.u * art.width, y = point.v * art.height;
      const hits = round.map((item, i) => ({ item, i, distance: Math.hypot(item.x - x, item.y - y) }))
        .filter(({ item, i }) => !found.has(i) && Math.abs(item.x - x) <= item.size * 0.5 && Math.abs(item.y - y) <= item.size * 0.5)
        .sort((a, b) => (b.i === selected) - (a.i === selected) || a.distance - b.distance);
      if (!hits.length) {
        message.textContent = 'Здесь другой фрагмент. Попробуйте ещё раз.';
        return;
      }
      const { item, i } = hits[0];
      found.add(i);
      const marker = document.createElement('span');
      marker.className = 'hunt-marker';
      marker.textContent = i + 1;
      marker.style.left = item.x / art.width * 100 + '%';
      marker.style.top = item.y / art.height * 100 + '%';
      marks.append(marker);
      selected = round.findIndex((_, n) => !found.has(n));
      renderChoices();
      const question = new URL('contacts.html', location.href);
      question.search = new URLSearchParams({topic:'buy',subject:'Аукцион № 317, лот 1 — Коронация Людовика XV. ' + item.label});
      question.hash = 'letter';
      questionLink.href = question.href;
      if (found.size === round.length) {
        message.textContent = 'Все три детали найдены! Сейчас появятся новые фрагменты.';
        timer = setTimeout(() => nextRound(true), 2000);
      } else message.textContent = 'Найдено: ' + item.label.toLocaleLowerCase('ru') + '.';
    }
    board.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      finger = e.pointerId;
      board.setPointerCapture(finger);
      inspectEvent(e);
    });
    board.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'touch' || e.pointerId === finger) inspectEvent(e);
    });
    board.addEventListener('pointerup', (e) => {
      if (finger !== e.pointerId) return;
      finger = null;
      const r = photo.getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
        inspectEvent(e);
        choose();
      }
      if (e.pointerType === 'touch') finishInspect();
    });
    board.addEventListener('pointercancel', () => { finger = null; finishInspect(); });
    board.addEventListener('pointerleave', () => { if (finger === null) finishInspect(); });
    board.addEventListener('contextmenu', (event) => { if (finger !== null) event.preventDefault(); });
    board.addEventListener('blur', finishInspect);
    board.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 0.008 : 0.035;
      const moves = {ArrowLeft:[-step,0], ArrowRight:[step,0], ArrowUp:[0,-step], ArrowDown:[0,step]};
      if (moves[e.key]) {
        e.preventDefault();
        inspect(point.u + moves[e.key][0], point.v + moves[e.key][1]);
      } else if (e.key === 'Escape') { finishInspect(); }
    });
    board.addEventListener('click', (e) => { if (e.detail === 0 && e.pointerType !== 'touch') { inspect(point.u, point.v); choose(); } });
    board.addEventListener('focus', () => { if (board.matches(':focus-visible')) inspect(point.u, point.v); });
    level.addEventListener('change', () => nextRound());
    find('.hunt-next').addEventListener('click', () => nextRound());
    addEventListener('pagehide', () => { clearTimeout(timer); finishInspect(); });
    addEventListener('pageshow', (e) => { if (e.persisted && found.size === round.length) nextRound(true); });
    nextRound();
  }).catch(() => { message.textContent = 'Фрагменты не загрузились. Обновите страницу, чтобы начать раунд.'; });
})();
