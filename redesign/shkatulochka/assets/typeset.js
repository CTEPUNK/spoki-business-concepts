(() => {
  'use strict';

  const blocks = [
    'h1', 'h2', 'h3', 'p', 'dt', 'dd', 'summary', '.action-label', '.byline',
    '.resource-list b', '.resource-list small', '.menu-link', '.person a',
    '.card-meta > span:first-child', '.tech', '.crumb a', '.sample-caption',
    '.foot-bottom span', '.eyebrow', '#viewer-label', '.hero-location', '.process-key'
  ].join(',');

  // Keep the final two words together when the line is wide enough. The span can
  // still wrap internally at large text sizes or in a very narrow column.
  function setTail(node) {
    if (node.nodeType !== Node.TEXT_NODE) return;
    const text = node.data;
    const words = [...text.matchAll(/[\p{L}\p{N}]+(?:[‑–-][\p{L}\p{N}]+)*/gu)];
    if (words.length < 3 || /(?:https?:\/\/|\S@\S)/.test(text)) return;
    const last = words[words.length - 1], previous = words[words.length - 2];
    if (!/\s/.test(text.slice(previous.index + previous[0].length, last.index))) return;
    const split = previous.index;
    const prefix = document.createTextNode(text.slice(0, split));
    const tail = document.createElement('span');
    tail.className = 'word-tail';
    tail.textContent = text.slice(split);
    node.replaceWith(prefix, tail);
  }

  function format(element) {
    if (!element?.matches(blocks) || element.closest('textarea,option,input,.word-tail')) return;
    for (const node of [...element.childNodes]) {
      if (node.nodeType !== Node.TEXT_NODE) continue;
      // Existing formatted runs keep their text node and selection across state updates.
      if (node.nextSibling?.classList?.contains('word-tail')) continue;
      setTail(node);
    }
  }

  function subtree(element) {
    if (element.nodeType !== Node.ELEMENT_NODE || element.matches('.word-tail,svg,option')) return;
    format(element);
    element.querySelectorAll(blocks).forEach(format);
  }

  subtree(document.body);
  new MutationObserver(records => {
    const changed = new Set();
    for (const record of records) {
      if (record.target.nodeType === Node.TEXT_NODE) changed.add(record.target.parentElement);
      else changed.add(record.target);
      for (const node of record.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE && !node.matches('.word-tail')) subtree(node);
      }
    }
    changed.forEach(format);
  }).observe(document.body, {childList:true, characterData:true, subtree:true});
})();
