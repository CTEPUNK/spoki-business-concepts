(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const esc = (value) =>
    String(value ?? '').replace(
      /[&<>"']/g,
      (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
    );
  const arrow =
    '<svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>';
  const link = (url, label, cls = 'text-link') =>
    '<a class="' + cls + '" href="' + esc(url) + '">' + esc(label) + arrow + '</a>';
  const path = (file, params = {}) => {
    const p = new URLSearchParams();
    for (const [key, val] of Object.entries(params)) if (val != null && val !== '') p.set(key, val);
    return file + (p.size ? '?' + p : '');
  };
  const cache = new Map();
  const get = (name) => {
    if (!cache.has(name))
      cache.set(
        name,
        fetch('assets/' + name).then((r) => {
          if (!r.ok) throw Error('Не удалось открыть каталог');
          return r.json();
        }),
      );
    return cache.get(name);
  };
  const money = (n) => new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
  window.Nik = { $, esc, arrow, link, path, get, money };
  const menu = $('#site-menu'),
    toggle = $('.menu-toggle');
  toggle.setAttribute('aria-controls', menu.id);
  toggle.setAttribute('aria-expanded', 'false');
  toggle.addEventListener('click', () => {
    menu.showModal();
    toggle.setAttribute('aria-expanded', 'true');
  });
  $('.close-dialog', menu).addEventListener('click', () => menu.close());
  menu.addEventListener('click', (e) => {
    if (e.target === menu && e.clientX < menu.getBoundingClientRect().left) menu.close();
  });
  let navigatingFromMenu = false;
  menu.addEventListener('click', (event) => {
    const destination = event.target.closest('a[href]');
    if (!destination) return;
    navigatingFromMenu = true;
    menu.close();
    const url = new URL(destination.href);
    if (url.pathname === location.pathname && url.search === location.search && url.hash) {
      const section = document.getElementById(url.hash.slice(1));
      if (section) {
        section.setAttribute('tabindex', '-1');
        requestAnimationFrame(() => section.focus({ preventScroll: true }));
      }
    }
  });
  menu.addEventListener('close', () => {
    toggle.setAttribute('aria-expanded', 'false');
    if (!navigatingFromMenu) toggle.focus({ preventScroll: true });
    navigatingFromMenu = false;
  });
  document.querySelectorAll('.desktop-nav a').forEach((a) => {
    if (new URL(a.href).pathname === location.pathname) a.setAttribute('aria-current', 'page');
  });
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = matchMedia('(hover:hover) and (pointer:fine)');
  function tracking(el, xprop, yprop, distance) {
    if (!el) return;
    const reset = () => {
      el.style.removeProperty(xprop);
      el.style.removeProperty(yprop);
    };
    el.addEventListener('pointermove', (e) => {
      if (!pointer.matches || motion.matches) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty(xprop, ((e.clientX - r.left) / r.width - 0.5) * distance + 'px');
      el.style.setProperty(yprop, ((e.clientY - r.top) / r.height - 0.5) * distance + 'px');
    });
    el.addEventListener('pointerleave', reset);
    motion.addEventListener('change', reset);
  }
  tracking($('.contact-hit'), '--mx', '--my', 6);
  let selectingWithMouse = false;
  const editableText = (el) => el instanceof HTMLTextAreaElement ||
    (el instanceof HTMLInputElement && /^(text|search|url|tel|email|password)$/.test(el.type));
  function endSelection() {
    selectingWithMouse = false;
    document.documentElement.classList.remove('selecting-text');
  }
  document.addEventListener('pointerdown', (event) => {
    endSelection();
    selectingWithMouse = event.pointerType === 'mouse' && event.button === 0;
  }, true);
  function showSelectionCursor() {
    if (!selectingWithMouse) return;
    const field = document.activeElement;
    const selected = editableText(field)
      ? field.selectionEnd > field.selectionStart
      : !document.getSelection()?.isCollapsed;
    document.documentElement.classList.toggle('selecting-text', selected);
  }
  document.addEventListener('selectionchange', showSelectionCursor);
  document.addEventListener('select', showSelectionCursor, true);
  document.addEventListener('pointermove', (event) => {
    if (selectingWithMouse && !(event.buttons & 1)) endSelection();
    else if (selectingWithMouse) showSelectionCursor();
  });
  for (const eventName of ['pointerup', 'pointercancel', 'dragend'])
    window.addEventListener(eventName, endSelection, true);
  window.addEventListener('blur', endSelection);
  document.addEventListener('visibilitychange', endSelection);

  const plate = $('.plate-link');
  if (plate) {
    const binding = $('.binding', plate);
    const label = $('#book-phase');
    const clamp = (value) => Math.max(0, Math.min(1, value));
    const ease = (value) => value * value * (3 - 2 * value);
    let frame = 0;
    let visible = false;
    function paintBinding() {
      frame = 0;
      const rect = plate.getBoundingClientRect();
      const top = rect.top + scrollY;
      const start = Math.max(0, top - innerHeight);
      const finish = Math.max(start + 82, top + rect.height * 0.02 - $('.mast').offsetHeight);
      const progress = motion.matches ? 1 : clamp((scrollY - start) / (finish - start));
      const cover = ease(clamp(progress / 0.51));
      const leaf = ease(clamp((progress - 0.54) / 0.46));
      binding.style.setProperty('--cover-turn', (-177.5 * cover).toFixed(2) + 'deg');
      binding.style.setProperty('--leaf-turn', (-178 * leaf).toFixed(2) + 'deg');
      binding.style.setProperty('--centre', (-25 * (1 - cover)).toFixed(2) + '%');
      binding.style.setProperty('--exposed', (50 * (1 - Math.max(0, -Math.cos(cover * Math.PI)))).toFixed(2) + '%');
      binding.style.setProperty('--cover-layer', cover < 0.99 ? '4' : '2');
      binding.style.setProperty('--lining', (1 - ease(clamp((leaf - 0.66) / 0.3))).toFixed(3));
      binding.style.setProperty('--leaf-opacity', (1 - ease(clamp((leaf - 0.86) / 0.14))).toFixed(3));
      const phase = progress < 0.29 ? 'Переплёт' : progress < 0.78 ? 'Титульный лист' : 'Гравюра';
      if (label.textContent !== phase) label.textContent = phase;
    }
    function schedule() {
      if (visible && !frame) frame = requestAnimationFrame(paintBinding);
    }
    function trackBook(event) {
      if (event.pointerType === 'touch' || motion.matches) return;
      const rect = plate.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      plate.style.setProperty('--tilt-x', (-y * 14).toFixed(2) + 'deg');
      plate.style.setProperty('--tilt-y', (x * 20).toFixed(2) + 'deg');
    }
    function levelBook() {
      plate.style.removeProperty('--tilt-x');
      plate.style.removeProperty('--tilt-y');
    }
    plate.addEventListener('pointermove', trackBook);
    plate.addEventListener('pointerleave', levelBook);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
      else { cancelAnimationFrame(frame); frame = 0; }
    });
    observer.observe(plate);
    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', schedule);
    addEventListener('pageshow', schedule);
    motion.addEventListener('change', () => { levelBook(); paintBinding(); });
    paintBinding();
  }
  if ($('#study')) {
    const notes = [
      [
        'Переплёт',
        'Крышки и корешок покрывает золотое тиснение. Кожаный переплёт сохранился со времени издания.',
      ],
      [
        'Титульный лист',
        'Титул выгравирован. Внутри книги набор изображений продолжают девять разворотных гравюр.',
      ],
      [
        'След воды',
        'У верхнего края листа виден развод от воды. Дом отдельно отмечает его в описании сохранности.',
      ],
    ];
    const question = $('#study-question');
    const seen = new Set(),
      buttons = [...document.querySelectorAll('[data-mark]')];
    const count = $('#mark-count'),
      annotation = $('#annotation'),
      reset = $('#study-reset');
    function progress() {
      count.textContent = seen.size === 3 ? 'Все три детали найдены' : seen.size + ' из 3 деталей';
      document.querySelectorAll('.ticks i').forEach((el, i) => el.classList.toggle('on', i < seen.size));
      reset.hidden = seen.size !== 3;
    }
    buttons.forEach((button, i) =>
      button.addEventListener('click', () => {
        seen.add(i);
        question.hidden = false;
        question.href = path('contacts.html', {
          topic: 'buy',
          subject: 'Аукцион № 317, лот 1 — Коронация Людовика XV. ' + notes[i][0],
        }) + '#letter';
        buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
        annotation.innerHTML = '<strong>' + notes[i][0] + '</strong><p>' + notes[i][1] + '</p>';
        progress();
      }),
    );
    reset.addEventListener('click', () => {
      seen.clear();
      question.hidden = true;
      question.removeAttribute('href');
      buttons.forEach((b) => b.setAttribute('aria-pressed', 'false'));
      annotation.innerHTML = '<strong>С чего начать?</strong><p>Выберите метку на фотографии.</p>';
      progress();
      buttons[0].focus({ preventScroll: true });
    });
  }
  if ($('#letter-form')) {
    const form = $('#letter-form'),
      panel = $('#letter-preview'),
      params = new URLSearchParams(location.search);
    const topics = {
      buy: 'Участие в торгах',
      sell: 'Оценка предмета',
      shop: 'Издание магазина',
      visit: 'Посещение дома',
    };
    const topic = params.get('topic');
    if (Object.hasOwn(topics, topic)) form.elements.topic.value = topic;
    form.elements.subject.value = (params.get('subject') || '').slice(0, 260);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const message = form.elements.message,
        body = message.value.trim();
      if (!body) {
        message.setCustomValidity('Введите вопрос');
        message.reportValidity();
        return;
      }
      const subject = [topics[form.elements.topic.value], form.elements.subject.value.trim()]
        .filter(Boolean)
        .join(' — ');
      $('#mail-subject').textContent = subject;
      $('#mail-body').textContent = body;
      $('#open-mail').href =
        'mailto:info@vnikitskom.ru?subject=' +
        encodeURIComponent(subject) +
        '&body=' +
        encodeURIComponent(body);
      form.hidden = true;
      panel.hidden = false;
      panel.focus();
    });
    form.elements.message.addEventListener('input', () => form.elements.message.setCustomValidity(''));
    $('#edit-letter').addEventListener('click', () => {
      panel.hidden = true;
      form.hidden = false;
      form.elements.message.focus();
    });
  }
})();
