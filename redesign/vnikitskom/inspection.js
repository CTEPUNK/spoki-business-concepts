(() => {
  'use strict';
  const lens = document.createElement('div');
  lens.className = 'inspection-lens';
  lens.setAttribute('aria-hidden', 'true');
  lens.hidden = true;
  const detail = new Image();
  detail.alt = '';
  lens.append(detail);

  const surfaces = [
    '.lot-card .card-image img', '.shop-card .card-image img', '.gallery-stage img',
    '.gallery-strip img', '.viewer-photo img', '.archive-feature img', '.archive-banner img',
    '.binding img', '.news-card .card-image img', '.document-photo img',
  ].join(',');
  const inspected = new WeakSet();
  let subject = null;
  let latest = null;
  let frame = 0;
  let detailTimer = 0;
  let innerDiameter = 0, outerDiameter = 0;

  function hide() {
    if (!subject) return;
    lens.hidden = true;
    subject = null;
    latest = null;
    cancelAnimationFrame(frame);
    clearTimeout(detailTimer);
    frame = 0;
  }

  // The subject and the glass share the same file, including its transparent edges.
  function show(image, u, v, clientX, clientY, width, height, pointerType) {
    if (!image.complete || !image.naturalWidth) { hide(); return; }
    if (subject !== image) {
      clearTimeout(detailTimer);
      subject = image;
      const parent = image.closest('dialog[open]') || document.body;
      if (lens.parentElement !== parent) parent.append(lens);
      let surface = image.parentElement;
      while (surface && getComputedStyle(surface).backgroundColor === 'rgba(0, 0, 0, 0)')
        surface = surface.parentElement;
      lens.style.backgroundColor = surface ? getComputedStyle(surface).backgroundColor : '#f8f5ef';
      if (image.dataset.catalogGroup && !inspected.has(image))
        detailTimer = setTimeout(() => loadOriginal(image), 140);
    }
    latest = { image, u, v, clientX, clientY, width, height, pointerType };
    if (!frame) frame = requestAnimationFrame(draw);
  }

  async function loadOriginal(image) {
    inspected.add(image);
    try {
      const record = await window.Nik.get(image.dataset.auction + '-detail-' + image.dataset.catalogGroup + '.json');
      const url = record[image.dataset.lot]?.photos[0];
      if (!url) return;
      if (subject !== image) { inspected.delete(image); return; }
      const source = new Image();
      source.src = url;
      await source.decode();
      if (subject !== image || !image.isConnected) { inspected.delete(image); return; }
      image.src = source.src;
      await image.decode();
      if (subject !== image || !latest) return;
      const r = image.getBoundingClientRect();
      const current = latest;
      const box = photoPoint(image, current.clientX - r.left, current.clientY - r.top);
      if (box) show(image, box.u, box.v, current.clientX, current.clientY, box.width, box.height, current.pointerType);
      else hide();
    } catch { /* The displayed preview remains available in the glass. */ }
  }

  function draw() {
    frame = 0;
    if (!latest) return;
    const { image, u, v, clientX, clientY, width, height, pointerType } = latest;
    if (!image.isConnected) { hide(); return; }
    lens.hidden = false;
    if (!outerDiameter) {
      lens.style.maxWidth = '';
      innerDiameter = lens.clientWidth;
      outerDiameter = lens.offsetWidth;
    }

    let diameter = outerDiameter;
    let position;
    if (pointerType === 'touch') {
      const gap = 12, margin = 4;
      const border = outerDiameter - innerDiameter;
      diameter = Math.min(outerDiameter, Math.max(border + 1, clientY - gap - margin));
      const x = Math.max(margin, Math.min(clientX - diameter / 2, innerWidth - diameter - margin));
      const y = clientY - gap - diameter;
      position = 'translate3d(' + x + 'px,' + y + 'px,0)';
    } else {
      position = 'translate3d(' + clientX + 'px,' + clientY + 'px,0) translate(-50%,-50%)';
    }
    const contentDiameter = diameter - (outerDiameter - innerDiameter);
    lens.style.maxWidth = diameter < outerDiameter ? contentDiameter + 'px' : '';
    const zoom = Math.max(2.8, contentDiameter / (Math.min(width, height) * 0.7));
    const w = width * zoom, h = height * zoom;
    const src = image.currentSrc || image.src;
    if (detail.src !== src) detail.src = src;
    detail.style.width = w + 'px';
    detail.style.height = h + 'px';
    detail.style.transform = 'translate3d(' + (-u * w) + 'px,' + (-v * h) + 'px,0)';
    lens.toggleAttribute('data-keyboard', pointerType === 'keyboard');
    lens.style.transform = position;
  }

  function photoPoint(image, x, y) {
    const w = image.clientWidth, h = image.clientHeight;
    if (!w || !h || !image.naturalWidth) return null;
    let width = w, height = h;
    const fit = getComputedStyle(image).objectFit;
    if (fit === 'contain' || fit === 'cover' || fit === 'scale-down') {
      const ratios = [w / image.naturalWidth, h / image.naturalHeight];
      const ratio = fit === 'cover' ? Math.max(...ratios)
        : Math.min(...ratios, fit === 'scale-down' ? 1 : Infinity);
      width = image.naturalWidth * ratio;
      height = image.naturalHeight * ratio;
    }
    const u = (x - (w - width) / 2) / width;
    const v = (y - (h - height) / 2) / height;
    return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? { u, v, width, height } : null;
  }

  const isPhoto = (image) => image instanceof HTMLImageElement && image.matches(surfaces);
  function inspect(event) {
    const image = event.target;
    if (event.pointerType === 'touch' || image.closest?.('.hunt-board')) return;
    if (event.buttons || !isPhoto(image)) { hide(); return; }
    inspectPhoto(image, event);
  }

  function inspectPhoto(image, point) {
    const spot = photoPoint(image, point.offsetX, point.offsetY);
    if (spot) show(image, spot.u, spot.v, point.clientX, point.clientY, spot.width, spot.height, point.pointerType);
    else hide();
  }

  let held = null;
  let suppressClick = null;
  function releaseTouch() {
    if (!held) return;
    clearTimeout(held.timer);
    held.image.removeEventListener('touchmove', preventHeldScroll);
    if (held.open) hide();
    held = null;
  }
  function preventHeldScroll(event) {
    if (held?.open && event.cancelable) event.preventDefault();
  }
  function touchPoint(event) {
    const { offsetX, offsetY, clientX, clientY, pointerType } = event;
    return { offsetX, offsetY, clientX, clientY, pointerType };
  }
  function startTouch(event) {
    releaseTouch();
    suppressClick = null;
    const image = event.target;
    if (!event.isPrimary || !isPhoto(image)) return;
    held = { image, id: event.pointerId, startX: event.clientX, startY: event.clientY,
      point: touchPoint(event), open: false };
    held.timer = setTimeout(() => {
      held.open = true;
      inspectPhoto(held.image, held.point);
    }, 380);
    image.addEventListener('touchmove', preventHeldScroll, { passive: false });
  }
  function moveTouch(event) {
    if (!held || event.pointerId !== held.id) return;
    if (!held.open && Math.hypot(event.clientX - held.startX, event.clientY - held.startY) > 8) {
      releaseTouch();
      return;
    }
    held.point = touchPoint(event);
    if (held.open) inspectPhoto(held.image, held.point);
  }
  function endTouch(event) {
    if (held?.id !== event.pointerId) return;
    if (held.open && event.type === 'pointerup') suppressClick = held.image.closest('a,button') || held.image;
    releaseTouch();
  }
  document.addEventListener('contextmenu', (event) => {
    if (held && held.image === event.target) event.preventDefault();
  });
  document.addEventListener('click', (event) => {
    if (suppressClick && suppressClick.contains(event.target) && event.detail > 0) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    suppressClick = null;
  }, true);
  document.addEventListener('pointerover', inspect);
  document.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') moveTouch(event);
    else inspect(event);
  }, { passive: true });
  document.addEventListener('pointerout', (event) => {
    if (event.pointerType !== 'touch' && event.target === subject) hide();
  });
  document.addEventListener('pointerdown', (event) => {
    if (!event.target.closest?.('.hunt-board')) hide();
    if (event.pointerType === 'touch') startTouch(event);
    else suppressClick = null;
  }, true);
  document.addEventListener('pointerup', endTouch, true);
  document.addEventListener('pointercancel', endTouch, true);
  document.addEventListener('scroll', hide, { capture: true, passive: true });
  document.addEventListener('close', hide, true);
  addEventListener('blur', hide);
  addEventListener('pagehide', () => { releaseTouch(); hide(); });
  addEventListener('resize', () => { outerDiameter = 0; hide(); });
  window.Nik.lens = { show, hide };
})();
