'use strict';

const one = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));

function wireMenu() {
  const dialog = one('#menu');
  const open = one('[data-menu-open]');
  open.addEventListener('click', () => {
    if (dialog.open) return;
    dialog.showModal();
    open.setAttribute('aria-expanded', 'true');
    document.documentElement.classList.add('menu-open');
    one('[data-menu-close]', dialog).focus();
  });
  one('[data-menu-close]', dialog).addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target.closest('a') || (event.target === dialog && !inside(event, dialog))) dialog.close();
  });
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('menu-open');
    open.setAttribute('aria-expanded', 'false');
    open.focus({ preventScroll: true });
  });
}

function inside(point, element) {
  const box = element.getBoundingClientRect();
  return (
    point.clientX >= box.left &&
    point.clientX <= box.right &&
    point.clientY >= box.top &&
    point.clientY <= box.bottom
  );
}

function wireWater() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const scenes = all('[data-water]');
  const active = new Set();
  let frame = 0;
  function render() {
    frame = 0;
    if (reduced.matches) return;
    for (const scene of active) {
      const rect = scene.getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, (innerHeight - rect.top) / (innerHeight + rect.height)));
      scene.style.setProperty('--s', (progress - 0.5).toFixed(3));
      if (scene.classList.contains('hero')) {
        const descent = Math.max(0, Math.min(1, scrollY / Math.min(360, rect.height)));
        scene.style.setProperty('--dive', descent.toFixed(3));
      }
    }
  }
  function update() {
    if (!frame && !reduced.matches) frame = requestAnimationFrame(render);
  }
  const view = new IntersectionObserver((entries) => {
    entries.forEach((entry) =>
      entry.isIntersecting ? active.add(entry.target) : active.delete(entry.target),
    );
    update();
  });
  scenes.forEach((scene) => view.observe(scene));
  const magnet = one('.magnet');
  const motionTargets = [magnet, ...scenes];
  motionTargets.forEach((target) => {
    let request = 0;
    let point;
    target.addEventListener('pointermove', (event) => {
      if (!fine.matches || reduced.matches || event.pointerType === 'touch') return;
      point = { x: event.clientX, y: event.clientY };
      if (request) return;
      request = requestAnimationFrame(() => {
        request = 0;
        if (!point) return;
        const rect = target.getBoundingClientRect();
        const norm = (value, start, size) => Math.max(-1, Math.min(1, ((value - start) / size) * 2 - 1));
        target.style.setProperty('--mx', norm(point.x, rect.left, rect.width).toFixed(3));
        target.style.setProperty('--my', norm(point.y, rect.top, rect.height).toFixed(3));
      });
    });
    target.addEventListener('pointerleave', () => {
      point = null;
      target.style.removeProperty('--mx');
      target.style.removeProperty('--my');
    });
  });
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update, { passive: true });
  reduced.addEventListener('change', update);
}

const rubles = (amount) => new Intl.NumberFormat('ru-RU').format(amount) + '\u00a0₽';
function keepDraftTail(line) {
  return line.replace(/(\S+)(?:\s+([·—–]))?\s+(\S+)$/u, (original, first, separator, last) => {
    if (first.length + last.length > 26) return original;
    return [first, separator, last].filter(Boolean).join('\u00a0');
  });
}
const moscowDate = (instant = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Moscow',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
const tomorrowInMoscow = () => {
  const next = new Date(moscowDate() + 'T12:00:00Z');
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
};
const dayOf = (value) => {
  if (!value) return null;
  const day = new Date(value + 'T12:00:00Z').getUTCDay();
  return day === 0 || day === 6 ? 'weekend' : 'weekday';
};
const longDate = (value) =>
  new Intl.DateTimeFormat('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(value + 'T12:00:00Z'));
const cleanGuests = (field) =>
  field.validity.valid && Number.isInteger(field.valueAsNumber) && field.valueAsNumber > 0;
const outText = { memo: '', request: '' };

const poolKit = 'Купальный костюм или плавки, сменная обувь и полотенце каждому гостю.';
const studioRoute =
  'Москва, ул. Автозаводская, 21, ФОК «Торпедо». От метро «Автозаводская» около 7 минут, от МЦК ЗИЛ около 5 минут. Центральный вход, прямо до автоматов, налево до серой двери, по лестнице на 2 этаж.';
const programs = {
  dsd: {
    kit: 'Полный комплект для погружения, материалы eLearning и сертификат участника входят в стоимость.',
    take: poolKit + ' Медицинскую анкету можно заранее попросить у инструктора.',
  },
  referral: {
    kit: 'Снаряжение на пять занятий в бассейне и материалы eLearning включены. После успешного завершения получите форму Referral.',
    take: poolKit + ' Уточните у инструктора подготовку к плавательному тесту.',
  },
  bubblemaker: {
    price: 6500,
    kit: 'Инструктор подберёт детский комплект и поможет его надеть. В программе один спуск и диплом. Условия аренды и дополнительного сертификата уточните у студии.',
    take: poolKit + ' Согласуйте возраст ребёнка, документы и размер снаряжения.',
  },
  seal: {
    price: 30000,
    kit: 'Включены учебник, брифинги, снаряжение, пять аквамиссий и сертификат Seal Team.',
    take: poolKit + ' Согласуйте документы и размер детского комплекта.',
  },
  'master-seal': {
    price: 55000,
    kit: 'Включены учебник, брифинги, снаряжение, десять аквамиссий и сертификат Master Seal Team.',
    take: poolKit + ' Сообщите инструктору о прохождении Seal Team.',
  },
  'open-water': {},
  mermaid: {},
  gift: {},
  other: {},
};

function wireForm(form, mode) {
  const isMemo = mode === 'memo';
  const program = form.elements.program;
  const guests = form.elements.guests;
  const date = form.elements.date;
  const together = form.elements.together;
  const topic = form.elements.topic;
  const result = one('#' + mode + '-result');
  const params = new URLSearchParams(location.search);
  const draft = isMemo ? null : one('#draft-text');
  let subject = '';

  function syncDraft() {
    const message = encodeURIComponent(draft.value);
    outText.request = draft.value;
    one('.to-telegram').href = 'https://t.me/nat_semenkova?text=' + message;
    one('.to-whatsapp').href = 'https://wa.me/79264944673?text=' + message;
    one('.to-email').href = 'mailto:info@divestudio.ru?subject=' + encodeURIComponent(subject) + '&body=' + message;
    one('[data-copy="request"]', result).disabled = !draft.value.trim();
    one('.copy-status', result).textContent = '';
  }

  function checkDate() {
    const mermaid = program.value === 'mermaid';
    const earliest = program.value === 'dsd' || mermaid ? tomorrowInMoscow() : moscowDate();
    date.min = mermaid && earliest < '2026-12-11' ? '2026-12-11' : earliest;
    const sunday = date.value && new Date(date.value + 'T12:00:00Z').getUTCDay() === 0;
    date.setCustomValidity(mermaid && sunday ? 'Для бассейнового занятия выберите будний день или субботу.' : '');
  }

  if (all('option', program).some((option) => option.value === params.get('program')))
    program.value = params.get('program');
  const raw = Number(params.get('guests'));
  if (Number.isInteger(raw) && raw >= 1 && raw <= 99) guests.value = raw;
  if (!isMemo) {
    checkDate();
    draft.addEventListener('input', syncDraft);
    if (params.get('day') === 'weekday') form.elements.day.value = 'weekday';
    if (/^\d{4}-\d{2}-\d{2}$/.test(params.get('date') || '') && params.get('date') >= date.min) {
      date.value = params.get('date');
      if (date.value) form.elements.day.value = dayOf(date.value);
    }
    together.checked = params.get('together') === '1';
    topic.value = (params.get('topic') || '').slice(0, 140);
  }

  function price() {
    const count = guests.valueAsNumber;
    if (!cleanGuests(guests))
      return { total: null, value: 'Укажите число гостей', note: 'Введите целое число от 1 до 99.' };
    if (program.value === 'dsd') {
      const discount = count >= 2 && form.elements.day.value === 'weekday' && together.checked;
      const total = count * (discount ? 5400 : 6000);
      const condition = discount
        ? 'Скидка 10% за одновременную оплату и прохождение.'
        : 'В будни для компании от двух гостей действует скидка 10% при одновременной оплате и прохождении.';
      return { total, value: rubles(total), note: 'Снаряжение включено. ' + condition, discount };
    }
    const config = programs[program.value];
    if (config && config.price)
      return {
        total: count * config.price,
        value: rubles(count * config.price),
        note:
          program.value === 'bubblemaker'
            ? 'Диплом входит в программу. Условия аренды и дополнительного сертификата уточните у студии.'
            : 'Снаряжение, учебник и сертификат включены.',
      };
    const notes = {
      referral:
        'За человека в бассейне: 33 000 ₽ в мини-группе, 42 000 ₽ индивидуально или 38 000 ₽ в паре по индивидуальному графику. Снаряжение включено.',
      'open-water':
        'Цена зависит от места и формата экзамена. В Подмосковье аренда включена, на море оплачивается отдельно.',
      mermaid:
        'В бассейне у метро «Авиамоторная» занятия по будням и субботам в 11:00 или 12:30. ' +
        (moscowDate() < '2026-12-11' ? 'Ближайшие пожелания по дате — с 11 декабря 2026 года. ' : '') +
        'Дату и место подтвердит инструктор.',
      gift: 'Стоимость зависит от программы, которую вы выберете в подарок.',
      other: 'Инструктор уточнит расписание и условия выбранной программы.',
    };
    return { total: null, value: 'По программе', note: notes[program.value] };
  }

  function state() {
    const p = new URLSearchParams({ program: program.value, guests: guests.value });
    if (!isMemo) {
      p.set('day', form.elements.day.value);
      if (date.value) p.set('date', date.value);
      if (
        program.value === 'dsd' &&
        form.elements.day.value === 'weekday' &&
        guests.valueAsNumber >= 2 &&
        together.checked
      )
        p.set('together', '1');
      if (program.value === 'other' && topic.value.trim()) p.set('topic', topic.value.trim());
    }
    return p;
  }

  function refresh(syncUrl = true) {
    for (const button of all('[data-step]', form)) {
      button.disabled = button.dataset.step === '-1' ? guests.valueAsNumber <= 1 : guests.valueAsNumber >= 99;
    }
    if (!isMemo) {
      checkDate();
      const eligible =
        program.value === 'dsd' && guests.valueAsNumber >= 2 && form.elements.day.value === 'weekday';
      one('#joint-row').hidden = !eligible;
      one('#topic-row').hidden = program.value !== 'other';
      const quote = price();
      one('#quote-label').textContent =
        quote.total === null
          ? 'Стоимость'
          : guests.valueAsNumber === 1
            ? 'За одного гостя'
            : 'За всех гостей';
      one('#quote-value').textContent = quote.value;
      one('#quote-text').textContent = quote.note;
      pairWords(one('.quote', form));
    }
    if (syncUrl && cleanGuests(guests)) {
      const url = new URL(location.href);
      url.search = state().toString();
      history.replaceState(null, '', url);
    }
  }

  form.addEventListener('input', (event) => {
    if (!isMemo && event.target === date && date.value) form.elements.day.value = dayOf(date.value);
    if (!isMemo && event.target.name === 'day' && date.value && dayOf(date.value) !== form.elements.day.value)
      date.value = '';
    refresh();
  });
  for (const button of all('[data-step]', form))
    button.addEventListener('click', () => {
      const value = cleanGuests(guests) ? guests.valueAsNumber : 1;
      guests.value = Math.max(1, Math.min(99, value + Number(button.dataset.step)));
      refresh();
    });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const selected = program.selectedOptions[0].textContent;
    if (isMemo) {
      const data = programs[program.value];
      const sections = [
        ['Что взять', data.take],
        ['Что выдадут', data.kit],
        ['Как добраться', studioRoute],
        [
          'У кого согласовать время',
          'Наталья Семенкова, +7 926 494-46-73, Telegram @nat_semenkova. Почта студии: info@divestudio.ru. Дождитесь подтверждения даты.',
        ],
      ];
      const dl = one('#memo-list');
      dl.replaceChildren();
      for (const [title, value] of sections) {
        const dt = document.createElement('dt');
        const dd = document.createElement('dd');
        dt.textContent = title;
        dd.textContent = value;
        dl.append(dt, dd);
      }
      const heading = selected + ' · гостей: ' + guests.value;
      one('#memo-meta').textContent = heading;
      one('#memo-request').href = 'contacts.html?' + state() + '#request';
      outText.memo = heading + '\n\n' + sections.map(([title, value]) => title + '\n' + value).join('\n\n');
    } else {
      const quote = price();
      const timing = date.value
        ? longDate(date.value)
        : form.elements.day.value === 'weekday'
          ? 'в будний день'
          : program.value === 'mermaid' ? 'в субботу' : 'в выходной день';
      const name = program.value === 'other' && topic.value.trim() ? topic.value.trim() : selected;
      const lines = [
        program.value === 'gift' || program.value === 'other'
          ? 'Здравствуйте! У меня вопрос для студии.'
          : 'Здравствуйте! Хочу согласовать время занятия.',
        'Программа: ' + name + '.',
        'Число гостей: ' + guests.value + '.',
        'Удобно: ' + timing.replace(/\.$/u, '') + '.',
      ];
      if (quote.total !== null) lines.push('Стоимость по прайсу: ' + quote.value + '.');
      if (quote.discount) lines.push('Оплачиваем и проходим программу одновременно, учитываем скидку 10%.');
      lines.push('Подскажите, пожалуйста, возможное время и подтвердите условия.');
      subject = 'Вопрос о программе: ' + name;
      draft.value = lines.map((line, index) =>
        index === 1 && program.value === 'other' && topic.value.trim() ? line : keepDraftTail(line)
      ).join('\n');
      syncDraft();
    }
    refresh();
    form.hidden = true;
    result.hidden = false;
    pairWords(result);
    one('.copy-status', result).textContent = '';
    one('h3', result).focus();
  });
  one('#' + mode + '-edit').addEventListener('click', () => {
    result.hidden = true;
    form.hidden = false;
    program.focus();
  });
  refresh(false);
}

async function copyOutput(button) {
  const value = outText[button.dataset.copy];
  if (!value) return;
  const output = button.closest('.output');
  const status = one('.copy-status', output);
  let copied = false;
  try {
    await navigator.clipboard.writeText(value);
    copied = true;
  } catch {
    const box = document.createElement('textarea');
    box.value = value;
    box.className = 'copy-box';
    output.append(box);
    box.select();
    try {
      copied = document.execCommand('copy');
    } catch {}
    box.remove();
    button.focus({ preventScroll: true });
  }
  status.textContent = copied ? 'Скопировано.' : 'Выделите и скопируйте текст выше.';
}

/* Inline pairs keep their real text and may wrap again when space runs out. */
const proseElements = [
  'h1','h2','h3','h4','p','dt','dd','li','figcaption','small','legend','summary',
  '.kicker > span','.crumbs > span','.rate-line > strong','.rate-line > div',
  '.fields label > span','.field > span','.quote strong','.quote > span',
  '.course-card > span','.hero-stats span','.list-meta','.contact-line > span',
  '.rate-name','.rate-line > div > a','.check-label','.draft-label','.head-phone span','.output .hint','.nav-groups a','.main-nav a',
  '.site-menu a','.text-link','.on-dark','.btn','.text-button','.permalink',
  '.contact-person span','.small-label','.item-title > span','.course-meta > span','.link-row a','.map-links a','.other-channels a','.return-strip a','.colophon a',
  'address','.word-label'
].join(',');

function pairWords(root = document) {
  for (const element of all(proseElements, root)) {
    if (element.closest('.word-pair') || element.querySelector('.word-pair, br')) continue;
    if (element.querySelector('p, h2, h3, li, dt, dd, small, input, select, button, a[href]')) continue;
    // Flex controls keep a single label beside their arrow.
    if (element.matches('.btn,.text-link,.on-dark,.text-button,.permalink,.return-strip a')) {
      for (const node of Array.from(element.childNodes)) {
        if (node.nodeType !== Node.TEXT_NODE || !node.textContent.trim()) continue;
        const label = document.createElement('span');
        label.className = 'word-label';
        node.replaceWith(label);
        label.append(node);
      }
      if (element.querySelector('.word-label')) {
        pairWords(element);
        continue;
      }
    }
    const nodes = [];
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.parentElement.closest('svg, script, style')) nodes.push(node);
    }
    const source = nodes.map((node) => node.data).join('');
    // Preserve thousands and their currency as a single price where space allows.
    const match = source.match(/(?:\d{1,3}(?:[\s\u00a0\u202f]+\d{3})*[\s\u00a0\u202f]*₽[.,)]*|[^\s·—–-][^\s]*\s+(?:[·—–-]\s+)?[^\s]+)\s*$/u);
    if (!match || !/\s/u.test(match[0].trim())) continue;
    const start = match.index;
    const end = source.trimEnd().length;
    let offset = 0;
    let first, last;
    for (const node of nodes) {
      if (!first && offset + node.length > start) first = [node, start - offset];
      if (!last && offset + node.length >= end) last = [node, end - offset];
      offset += node.length;
    }
    if (!first || !last) continue;
    const range = document.createRange();
    range.setStart(...first);
    range.setEnd(...last);
    const pair = document.createElement('span');
    pair.className = 'word-pair';
    pair.append(range.extractContents());
    range.insertNode(pair);
  }
}

function wireSelectionCursor() {
  let mouseDown = false;
  function end() {
    mouseDown = false;
    document.documentElement.classList.remove('selecting-text');
  }
  function select() {
    if (mouseDown) document.documentElement.classList.add('selecting-text');
  }
  document.addEventListener('pointerdown', (event) => {
    end();
    mouseDown = event.pointerType === 'mouse' && event.button === 0;
  }, true);
  document.addEventListener('selectstart', select);
  document.addEventListener('select', select, true);
  document.addEventListener('selectionchange', () => {
    if (!document.getSelection()?.isCollapsed) select();
  });
  addEventListener('pointerup', end, true);
  addEventListener('pointercancel', end, true);
  addEventListener('blur', end);
}

function wireDescent() {
  const sequence = one('[data-descent]');
  if (!sequence) return;
  const steps = all('.descent-list li', sequence);
  const subject = one('.swim-pair', sequence);
  const route = one('.swim-route', sequence);
  const length = route.getTotalLength();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  function paint() {
    frame = 0;
    const y = innerHeight * .59;
    const bounds = one('.sequence-instructions', sequence).getBoundingClientRect();
    const t = Math.max(0, Math.min(1, (innerHeight * .8 - bounds.top) / (bounds.height + innerHeight * .25)));
    const point = route.getPointAtLength(length * (motion.matches ? .62 : t));
    subject.setAttribute('transform', 'translate(' + point.x.toFixed(1) + ' ' + point.y.toFixed(1) + ')');
    let current = -1;
    for (const [i, step] of steps.entries()) {
      if (step.getBoundingClientRect().top <= y) current = i;
    }
    steps.forEach((step, i) => step.toggleAttribute('data-current', !motion.matches && i === current));
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  motion.addEventListener('change', schedule);
  paint();
}

pairWords();
wireSelectionCursor();
wireDescent();


wireMenu();
wireWater();
if (one('#request-form')) wireForm(one('#request-form'), 'request');
if (one('#memo-form')) wireForm(one('#memo-form'), 'memo');
all('[data-copy]').forEach((button) => button.addEventListener('click', () => copyOutput(button)));

function wirePhotos() {
  const photos = all('main figure.photo, .intro-photo, .sequence-photo, .documentary-photo');
  if (!photos.length) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'image-dialog';
  dialog.setAttribute('aria-label', 'Просмотр фотографии');
  dialog.innerHTML = '<button type="button" class="image-close" aria-label="Закрыть фотографию"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></button><figure><figcaption></figcaption></figure>';
  document.body.append(dialog);
  const large = new Image();
  const caption = one('figcaption', dialog);
  const close = one('button', dialog);
  let trigger;
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('photo-open');
    trigger?.focus({ preventScroll: true });
    large.remove();
    large.removeAttribute('src');
  });
  for (const figure of photos) {
    const image = one('img', figure);
    if (!image) continue;
    const button = document.createElement('button');
    button.className = 'photo-expand';
    button.type = 'button';
    button.setAttribute('aria-label', 'Увеличить фото — ' + image.alt);
    button.setAttribute('aria-haspopup', 'dialog');
    button.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M8.5 3.5h-5v5m12-5h5v5m-17 7v5h5m12-5v5h-5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    // In the picture header this control shares the photo container with the full-width image.
    figure.append(button);
    const show = () => {
      if (dialog.open) return;
      trigger = button;
      large.alt = image.alt;
      large.src = image.dataset.full || image.currentSrc || image.src;
      caption.before(large);
      caption.textContent = one('figcaption', figure)?.textContent || image.alt;
      pairWords(dialog);
      document.documentElement.classList.add('photo-open');
      dialog.showModal();
      close.focus({ preventScroll: true });
    };
    button.addEventListener('click', show);
    image.addEventListener('click', show);
  }
}
wirePhotos();
