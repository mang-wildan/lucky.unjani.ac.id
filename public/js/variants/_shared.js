export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function append(parent, ...children) {
  for (const child of children) parent.append(child);
  return parent;
}

export function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export function animate(node, keyframes, options = {}) {
  if (!node || typeof node.animate !== 'function') return Promise.resolve();
  return node
    .animate(keyframes, {
      fill: 'both',
      ...options
    })
    .finished.catch(() => {});
}

export function cancelAnimations(root) {
  if (!root) return;
  for (const node of [root, ...root.querySelectorAll('*')]) {
    if (typeof node.getAnimations !== 'function') continue;
    for (const animation of node.getAnimations()) {
      animation.cancel();
    }
  }
}

export function randomInt(maxExclusive) {
  return Math.floor(Math.random() * Math.max(1, maxExclusive));
}

export function shuffle(values) {
  const copy = [...values];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = randomInt(index + 1);
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

export function afterFontsReady(callback) {
  if (!document.fonts?.ready) {
    callback();
    return () => {};
  }
  let active = true;
  document.fonts.ready.then(() => {
    if (active) callback();
  }).catch(() => {});
  return () => {
    active = false;
  };
}

export function resizeObserver(target, callback) {
  if (typeof ResizeObserver !== 'function') return () => {};
  const observer = new ResizeObserver(() => callback());
  observer.observe(target);
  return () => observer.disconnect();
}

export function wrapText(text, maxChars, maxLines) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return Array.from({ length: maxLines }, () => '');

  const lines = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxChars) {
      current = next;
      continue;
    }
    if (current) lines.push(current);
    current = word;
    if (current.length > maxChars) {
      while (current.length > maxChars) {
        lines.push(current.slice(0, maxChars));
        current = current.slice(maxChars);
      }
    }
  }
  if (current) lines.push(current);

  while (lines.length < maxLines) lines.push('');
  if (lines.length > maxLines) {
    const merged = lines.slice(0, maxLines);
    merged[maxLines - 1] = merged[maxLines - 1].slice(0, maxChars);
    return merged;
  }
  return lines;
}

export function setResultText(node, value) {
  if (node) node.textContent = value == null ? '' : String(value);
}

export function setMaskedWords(node, value) {
  if (!node) return [];
  node.replaceChildren();
  const words = String(value ?? '').trim().split(/\s+/).filter(Boolean);
  const inners = [];
  words.forEach((word, index) => {
    const mask = document.createElement('span');
    mask.className = 'reveal-word';
    const inner = document.createElement('span');
    inner.className = 'reveal-word-inner';
    inner.textContent = word;
    mask.append(inner);
    node.append(mask);
    if (index < words.length - 1) {
      node.append(document.createTextNode(' '));
    }
    inners.push(inner);
  });
  return inners;
}

export function rosetteBadge(className = '') {
  const badge = document.createElement('span');
  badge.className = `rosette-badge ${className}`.trim();
  const img = document.createElement('img');
  img.src = '/img/motifs/seal-rosette.svg';
  img.alt = '';
  img.width = 96;
  img.height = 96;
  img.setAttribute('aria-hidden', 'true');
  badge.append(img);
  return badge;
}

export function ensureChoreographyStyles() {
  const root = document.querySelector('.front-page');
  const version = root
    ? getComputedStyle(root).getPropertyValue('--choreo-version').trim()
    : '';
  if (version === '10') return true;
  window.location.reload();
  return false;
}
