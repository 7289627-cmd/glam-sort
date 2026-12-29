// These functions run inside the page, before the game's own code.

/**
 * Notes when tiles are on the board, when a tap would be answered, and when each picture on screen has arrived.
 * `ready` is the first moment when the tiles, the backdrop and the answer are all there. A person needs a moment to
 * see that, so the tap comes 700 ms later. `answer` is how long that first tap then waits.
 */
export function watchStart() {
  const s = (globalThis.__speed = { board: 0, listens: 0, tiles: 0, all: 0, backdrop: 0, ready: 0, answer: 0 });
  const add = globalThis.EventTarget.prototype.addEventListener;
  globalThis.EventTarget.prototype.addEventListener = function (type, ...rest) {
    if (type === 'pointerdown' && this?.classList?.contains('cg-root')) s.listens = globalThis.performance.now();
    return add.call(this ?? globalThis, type, ...rest);
  };
  const loaded = (sel) => {
    const seen = [...globalThis.document.querySelectorAll(sel)].filter((i) => !i.hidden && i.offsetWidth > 0);
    return seen.length > 0 && seen.every((i) => i.complete && i.naturalWidth > 0);
  };
  const backdrop = () => {
    const css = globalThis.getComputedStyle(globalThis.document.querySelector('.cg-studio')).backgroundImage;
    const url = /url\("([^"]+)"\)/.exec(css)?.[1] ?? '';
    return globalThis.performance.getEntriesByName(url).find((e) => e.responseEnd > 0)?.responseEnd ?? 0;
  };
  const tap = () => {
    const face = globalThis.document.querySelector('.cg-tile.playable:enabled');
    const r = face.getBoundingClientRect();
    const at = { clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, isPrimary: true, bubbles: true };
    const asked = globalThis.performance.now();
    face.dispatchEvent(new globalThis.PointerEvent('pointerdown', { ...at, cancelable: true }));
    if (globalThis.document.querySelector('[data-card]')) s.answer = globalThis.performance.now() - asked;
  };
  const note = (key, ok) => {
    if (s[key] === 0 && ok()) s[key] = globalThis.performance.now();
  };
  const ready = () => s.tiles > 0 && s.backdrop > 0 && s.listens > 0;
  const seen = () => {
    s.ready = globalThis.performance.now();
    globalThis.setTimeout(tap, 700);
  };
  const look = () => {
    if (globalThis.document.querySelector('.cg-tile')) {
      note('board', () => true);
      note('tiles', () => loaded('.cg-tile-img'));
      note('all', () => loaded('.cg-studio img'));
      s.backdrop ||= backdrop();
      if (s.ready === 0 && ready()) seen();
    }
    if (s.ready === 0 || s.all === 0) globalThis.setTimeout(look, 16);
  };
  look();
}

/** Takes twelve tiles, matches first, and measures every frame while they fly. */
export async function flyTiles() {
  const d = globalThis.document;
  const frames = [];
  const slow = [];
  const seen = new globalThis.PerformanceObserver((list) => slow.push(...list.getEntries().map((e) => e.duration)));
  seen.observe({ type: 'long-animation-frame' });
  let last = globalThis.performance.now();
  let on = true;
  const frame = (now) => {
    frames.push(now - last);
    last = now;
    if (on) globalThis.requestAnimationFrame(frame);
  };
  globalThis.requestAnimationFrame(frame);
  const wait = (ms) => new Promise((resolve) => globalThis.setTimeout(resolve, ms));
  const next = () => {
    const open = [...d.querySelectorAll('.cg-tile.playable:not(.iced):not(.mystery)')];
    const held = [...d.querySelectorAll('[data-card] img')].map((i) => i.alt);
    const count = (el) =>
      held.filter((k) => k === el.ariaLabel).length * 10 + open.filter((o) => o.ariaLabel === el.ariaLabel).length;
    return open.sort((a, b) => count(b) - count(a))[0];
  };
  for (let i = 0; i < 12; i += 1) {
    const el = next();
    if (!el) break;
    const r = el.getBoundingClientRect();
    const at = { clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, isPrimary: true, bubbles: true };
    el.dispatchEvent(new globalThis.PointerEvent('pointerdown', { ...at, cancelable: true }));
    await wait(330);
  }
  await wait(600);
  on = false;
  seen.disconnect();
  const sorted = frames.slice(2).sort((a, b) => a - b);
  return {
    frames: sorted.length,
    longest: sorted.at(-1),
    p95: sorted[Math.floor(sorted.length * 0.95)],
    slow: slow.length,
    slowest: Math.max(0, ...slow),
  };
}
