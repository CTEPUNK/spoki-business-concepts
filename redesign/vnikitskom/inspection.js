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
  const fine = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  const inspected = new WeakSet();
  let subject = null;
  let latest = null;
  let frame = 0;
  let detailTimer = 0;

  function hide() {
    lens.hidden = true;
    subject = null;
    latest = null;
    cancelAnimationFrame(frame);
    clearTimeout(detailTimer);
    frame = 0;
  }

  // The subject and the glass share the same file, including its transparent edges.
  function show(image, u, v, clientX, clientY, width, height) {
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
    latest = { image, u, v, clientX, clientY, width, height };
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
      const p = latest;
      image.src = source.src;
      await image.decode();
      if (subject !== image || !p) return;
      const r = image.getBoundingClientRect();
      const current = latest || p;
      const box = photoPoint(image, current.clientX - r.left, current.clientY - r.top);
      if (box) show(image, box.u, box.v, current.clientX, current.clientY, box.width, box.height);
      else hide();
    } catch { /* The displayed preview remains available in the glass. */ }
  }

  function draw() {
    frame = 0;
    if (!latest) return;
    const { image, u, v, clientX, clientY, width, height } = latest;
    if (!image.isConnected) { hide(); return; }
    lens.hidden = false;
    const size = lens.clientWidth;
    const zoom = Math.max(2.8, size / (Math.min(width, height) * 0.7));
    const w = width * zoom;
    const h = height * zoom;
    const src = image.currentSrc || image.src;
    if (detail.src !== src) detail.src = src;
    detail.style.width = w + 'px';
    detail.style.height = h + 'px';
    detail.style.transform = 'translate(' + (size / 2 - u * w) + 'px,' + (size / 2 - v * h) + 'px)';
    const outer = lens.offsetWidth;
    const gutter = 8;
    const left = clientX + outer + 22 < innerWidth ? clientX + 18 : clientX - outer - 18;
    const top = clientY > outer + 32 ? clientY - outer - 12 : clientY + 22;
    lens.style.left = Math.max(gutter, Math.min(innerWidth - outer - gutter, left)) + 'px';
    lens.style.top = Math.max(gutter, Math.min(innerHeight - outer - gutter, top)) + 'px';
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

  function inspect(event) {
    if (event.pointerType === 'touch' || event.target.closest?.('.hunt-board')) return;
    const image = event.target;
    if (!fine.matches || event.buttons ||
        !(image instanceof HTMLImageElement) || !image.matches(surfaces)) { hide(); return; }
    const spot = photoPoint(image, event.offsetX, event.offsetY);
    if (spot) show(image, spot.u, spot.v, event.clientX, event.clientY, spot.width, spot.height);
    else hide();
  }
  let held = null;
  let suppressClick = null;
  function releaseTouch() {
    if (!held) return;
    clearTimeout(held.timer);
    held.image.removeEventListener('touchmove', moveTouch);
    held.image.removeEventListener('touchend', endTouch);
    held.image.removeEventListener('touchcancel', endTouch);
    if (held.open) hide();
    held = null;
  }
  function sampleTouch(touch) {
    const image = held.image;
    const r = image.getBoundingClientRect();
    const spot = photoPoint(image, touch.clientX - r.left, touch.clientY - r.top);
    if (spot) show(image, spot.u, spot.v, touch.clientX, touch.clientY, spot.width, spot.height);
    else hide();
  }
  function moveTouch(event) {
    if (!held) return;
    if (event.touches.length !== 1) { releaseTouch(); return; }
    const touch = event.touches[0];
    if (!held.open) {
      if (Math.hypot(touch.clientX - held.x, touch.clientY - held.y) > 8) releaseTouch();
      return;
    }
    if (event.cancelable) event.preventDefault();
    sampleTouch(touch);
  }
  function endTouch() {
    if (held?.open) suppressClick = held.image.closest('a,button') || held.image;
    releaseTouch();
  }
  document.addEventListener('touchstart', (event) => {
    releaseTouch();
    suppressClick = null;
    const image = event.target;
    if (event.touches.length !== 1 || !(image instanceof HTMLImageElement) ||
        !image.matches(surfaces) || image.closest('.binding')) return;
    const touch = event.touches[0];
    held = { image, x: touch.clientX, y: touch.clientY, open: false };
    held.timer = setTimeout(() => {
      held.open = true;
      sampleTouch(touch);
    }, 380);
    image.addEventListener('touchmove', moveTouch, {passive:false});
    image.addEventListener('touchend', endTouch);
    image.addEventListener('touchcancel', endTouch);
  }, {passive:true});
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
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') suppressClick = null;
  }, true);
  addEventListener('pagehide', releaseTouch);

  document.addEventListener('pointerover', inspect);
  document.addEventListener('pointermove', inspect, { passive: true });
  document.addEventListener('pointerout', (e) => { if (e.target === subject) hide(); });
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest?.('.hunt-board')) hide(); }, true);
  document.addEventListener('scroll', hide, { capture: true, passive: true });
  document.addEventListener('close', hide, true);
  addEventListener('blur', hide);
  addEventListener('pagehide', hide);
  addEventListener('resize', hide);
  window.Nik.lens = { show, hide };
})();
