(() => {
  "use strict";

  // A mouse drag keeps the ticket cursor until the button is released.
  // Native selection, the clipboard and editable controls retain their own behaviour.
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const editable = "input, textarea, [contenteditable=true]";
  const html = document.documentElement;
  let tracking = false, field = null;
  function finishSelection() {
    tracking = false;
    field = null;
    html.classList.remove("selecting-text");
  }
  function showSelection() {
    if (!tracking) return;
    const selected=field && typeof field.selectionStart === "number" ? field.selectionStart !== field.selectionEnd : !getSelection().isCollapsed;
    if (selected) html.classList.add("selecting-text");
  }
  document.addEventListener("pointerdown", event => {
    finishSelection();
    tracking = fine.matches && event.pointerType === "mouse" && event.button === 0;
    if (tracking) field=event.target.closest(editable);
  }, true);
  document.addEventListener("selectstart", () => {
    if (tracking) html.classList.add("selecting-text");
  });
  document.addEventListener("selectionchange", showSelection);
  document.addEventListener("select", showSelection, true);
  window.addEventListener("pointerup", finishSelection, true);
  window.addEventListener("pointercancel", finishSelection, true);
  window.addEventListener("blur", finishSelection);

  // Keep the last two words together when they fit. An oversized pair wraps
  // inside its own line. Spaces in the text and on the clipboard stay ordinary.
  const reading = "h1,h2,h3,p,figcaption,dt,dd,th,td,label,summary,.link-label,.session-title,.state,.tile-meta,.row-terms,.breadcrumbs>span,.foot-meta>span,.feature-venue>span,.feature-details>span,.choose-slot strong,.comparison th a";
  function pairEnding(el) {
    if (el.childElementCount && el.lastElementChild?.classList.contains("word-pair") && !el.lastElementChild.nextSibling?.textContent.trim()) return;
    const node = el.lastChild;
    if (node?.nodeName === "EM") {
      const before=node.previousSibling;
      const last=before?.nodeType===Node.TEXT_NODE && before.data.match(/\S+\s+$/u);
      if (last && /^\S+$/u.test(node.textContent.trim())) {
        const tail=before.splitText(last.index), pair=document.createElement("span");
        pair.className="word-pair";tail.before(pair);pair.append(tail,node);
      } else { pairEnding(node); }
      return;
    }
    if (!node || node.nodeType !== Node.TEXT_NODE) return;
    const match = node.data.match(/(?:\d{1,3}(?:[ \u00a0\u202f]\d{3})+|[^\s]+)[ \u00a0\u202f]+[^\s]+\s*$/u);
    if (!match || /[<>]/.test(match[0]) || !/[\p{L}\p{N}]/u.test(match[0])) return;
    const tail = node.splitText(match.index);
    const pair = document.createElement("span");
    pair.className = "word-pair";
    tail.replaceWith(pair);
    pair.append(tail);
  }
  document.querySelectorAll(reading).forEach(pairEnding);
  const observer = new MutationObserver(changes => {
    const dirty = new Set();
    for (const change of changes) {
      const el = change.target.nodeType === Node.ELEMENT_NODE ? change.target : change.target.parentElement;
      if (!el || el.closest(".word-pair")) continue;
      const owner = el.closest(reading);
      if (owner) dirty.add(owner);
    }
    dirty.forEach(pairEnding);
    observer.takeRecords();
  });
  observer.observe(document.body, {childList: true, subtree: true, characterData: true});

  // Catalogue thumbnails open their programme. On that page every photograph
  // can be inspected at its natural aspect ratio, using its own full image.
  for (const img of document.querySelectorAll("main figure img")) {
    const figure = img.closest("figure");
    let anchor = img.closest("a");
    if (!anchor) {
      anchor = document.createElement("a");
      anchor.href = img.currentSrc || img.src;
      img.before(anchor);
      anchor.append(img);
    }
    anchor.href = img.dataset.full || img.getAttribute("src");
    anchor.classList.add("photo-open");
    anchor.setAttribute("aria-label", "Увеличить изображение. " + (figure.querySelector("figcaption")?.textContent || img.alt));
  }

  let viewer, large, caption, close, opener;
  function openImage(anchor) {
    if (!viewer) {
      viewer = document.createElement("dialog");
      viewer.className = "photo-view";
      viewer.setAttribute("aria-label", "Фотография крупным планом");
      viewer.innerHTML = '<button type="button" class="close" aria-label="Закрыть фотографию"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19"/></svg></button><figure><img alt=""><figcaption></figcaption></figure>';
      document.body.append(viewer);
      large = viewer.querySelector("img");
      caption = viewer.querySelector("figcaption");
      close = viewer.querySelector("button");
      close.addEventListener("click", () => viewer.close());
      viewer.addEventListener("click", event => { if (event.target === viewer) viewer.close(); });
      viewer.addEventListener("close", () => opener?.focus({preventScroll: true}));
    }
    const img = anchor.querySelector("img");
    const preview = img.currentSrc || img.src;
    opener = anchor;
    large.alt = img.alt;
    large.onerror = () => { large.onerror = null; large.src = preview; };
    large.src = anchor.href;
    caption.textContent = anchor.closest("figure")?.querySelector("figcaption")?.textContent || img.alt;
    viewer.showModal();
    close.focus();
  }
  document.addEventListener("click", event => {
    const anchor = event.target.closest("a.photo-open");
    if (!anchor || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openImage(anchor);
  });
})();
