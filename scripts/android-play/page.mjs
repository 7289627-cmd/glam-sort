// The game's own page. On an emulator the page of a finished store file can be read; on a real phone it can not.
import { adb, nap, PKG, sh } from './phone.mjs';

const PORT = 9333;
let socket = null;
let id = 0;

async function gamePage() {
  const pages = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  return pages.find((p) => p.url.startsWith('https://localhost'));
}
/** Where the page begins on the screen. Asked for at every tap: right after a start it still says 0, and then every tap
 * lands higher than meant, by the height of the status bar. */
async function corner() {
  const { screenX = 0, screenY = 0 } = JSON.parse((await gamePage()).description || '{}');
  return { x: screenX, y: screenY };
}
async function tryConnect() {
  const pid = sh(`pidof ${PKG}`).trim();
  adb('forward', `tcp:${PORT}`, `localabstract:webview_devtools_remote_${pid}`);
  const page = await gamePage();
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  socket = ws;
}
export async function connect() {
  socket?.close();
  socket = null;
  for (let i = 0; i < 60 && !socket; i += 1) {
    try {
      await tryConnect();
    } catch {
      await nap(1000);
    }
  }
  if (!socket) throw Error('The game page never answered');
}

function read(fn) {
  id += 1;
  const mine = id;
  return new Promise((resolve, reject) => {
    const late = setTimeout(() => reject(Error('The page did not answer within 15 seconds')), 15_000);
    const hear = (event) => {
      const { id: theirs, error, result } = JSON.parse(event.data);
      if (theirs !== mine) return;
      clearTimeout(late);
      socket.removeEventListener('message', hear);
      const problem = error ?? result.exceptionDetails;
      if (problem) reject(Error(JSON.stringify(problem)));
      else resolve(result.result.value);
    };
    socket.addEventListener('message', hear);
    const params = { expression: `(${fn})()`, returnByValue: true };
    socket.send(JSON.stringify({ id: mine, method: 'Runtime.evaluate', params }));
  });
}

// Runs inside the game's page.
function lookAround() {
  const { document, devicePixelRatio: px } = globalThis;
  const all = (css) => [...document.querySelectorAll(css)];
  const middle = (el) => {
    const r = el.getBoundingClientRect();
    return { x: (r.x + r.width / 2) * px, y: (r.y + r.height / 2) * px, seen: r.width > 0 };
  };
  const button = (el) => ({
    act: el.dataset.act,
    arg: el.dataset.arg ?? '',
    text: el.textContent.trim(),
    ...middle(el),
  });
  const card = document.querySelector('.modal-backdrop .card');
  return {
    tiles: all('.cg-tile[data-tile]:enabled').map((el) => ({
      uid: el.dataset.tile,
      name: el.getAttribute('aria-label'),
      ...middle(el),
    })),
    left: all('.cg-tile[data-tile]').length,
    tray: all('.cg-tray-slots [data-card]').length,
    stage: document.querySelector('[data-cg-stage-lbl]').textContent,
    buttons: all('button[data-act]:not([data-tile])')
      .map(button)
      .filter((b) => b.seen),
    tab: document.querySelector('.cg-tab.active')?.dataset.cgTab ?? '',
    card: card ? card.textContent.replace(/\s+/g, ' ').trim().slice(0, 160) : '',
  };
}
export const look = () => read(lookAround);

export async function tap(at) {
  const { x, y } = await corner();
  sh(`input tap ${Math.round(at.x + x)} ${Math.round(at.y + y)}`);
}

/** Waits until the page looks as asked. Gives null when the time is up. */
export async function until(test, seconds) {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    const s = await look().catch(() => null);
    if (s && test(s)) return s;
    await nap(500);
  }
  return null;
}
export const has = (s, act) => s.buttons.some((b) => b.act === act);
export async function press(act, arg = '') {
  const fits = (b) => b.act === act && (arg === '' || b.arg === arg);
  const button = (await look()).buttons.filter(fits).at(-1);
  if (!button) throw Error(`No button ${act} ${arg}`);
  await tap(button);
  await nap(900);
}
