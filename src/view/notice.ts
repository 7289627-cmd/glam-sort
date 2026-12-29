const STYLE = [
  'position:fixed;z-index:200;left:50%;top:max(14px,env(safe-area-inset-top));transform:translateX(-50%)',
  'width:max-content;max-width:min(92vw,460px);padding:10px 20px;border-radius:18px;pointer-events:none',
  'background:linear-gradient(#8c2255,#5e1238);color:#ffefc2;border:2px solid #ffd277',
  'box-shadow:0 8px 22px #25041a99;font:800 14px/1.35 var(--font);text-align:center;text-wrap:balance',
].join(';');
let timer = 0;

export function hideNotice(): void {
  window.clearTimeout(timer);
  document.querySelector('[data-notice]')?.remove();
}

/** One short line above the game. It stays until it is replaced or hidden, unless `ms` is given. */
export function showNotice(text: string, ms?: number): void {
  hideNotice();
  const el = document.createElement('div');
  el.dataset['notice'] = '';
  el.setAttribute('role', 'status');
  el.style.cssText = STYLE;
  el.textContent = text;
  document.body.append(el);
  if (ms !== undefined) timer = window.setTimeout(hideNotice, ms);
}
