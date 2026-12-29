import { createServer } from 'vite';

// Plans taps with the game's own rules, so a plan always holds on whatever board this build deals.
export async function loadRules() {
  const vite = await createServer({
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    const { stepCg } = await vite.ssrLoadModule('/src/core/cg-engine.ts');
    const { isTilePlayable } = await vite.ssrLoadModule('/src/core/layouts.ts');
    return {
      pick: (s, uid) => stepCg(s, { type: 'pick', tileUid: uid }).state,
      open: (s) => s.tiles.filter((t) => !t.mystery && isTilePlayable(t, s.tiles)),
    };
  } finally {
    await vite.close();
  }
}

// Boards are dealt so that tapping tiles in id order clears them, three of a kind at a time.
export const solution = (state) => state.tiles.map((t) => t.uid).sort((a, b) => a - b);

const inTray = (s, kind) => s.tray.filter((t) => t.kind === kind).length;

// Finishes a half-played board, matching whenever it can. Returns null if this order gets stuck.
function finish(rules, start) {
  const path = [];
  const seen = new Set();
  let looks = 0;
  const go = (s) => {
    if (s.modal.kind === 'clear') return true;
    const key = s.tiles.map((t) => t.uid).join();
    if (s.tray.length >= 6 || seen.has(key) || looks > 4000) return false;
    seen.add(key);
    looks += 1;
    const options = rules.open(s).sort((a, b) => inTray(s, b.kind) - inTray(s, a.kind) || a.uid - b.uid);
    for (const t of options) {
      path.push(t.uid);
      if (go(rules.pick(s, t.uid))) return true;
      path.pop();
    }
    return false;
  };
  return go(start) ? path : null;
}

function longestWait(rules, start, taps) {
  let s = start;
  let [wait, worst] = [0, 0];
  for (const uid of taps) {
    const { cleared } = s;
    s = rules.pick(s, uid);
    wait = s.cleared > cleared ? 0 : wait + 1;
    worst = Math.max(worst, wait);
  }
  return worst;
}

// Every way to reach six of seven slots with exactly one open tile that saves the tray.
function tightTrays(rules, start) {
  const found = [];
  const seen = new Set();
  const go = (s, taps) => {
    const key = s.tray
      .map((t) => t.uid)
      .sort()
      .join();
    if (seen.has(key) || seen.size > 20000) return;
    seen.add(key);
    const open = rules.open(s);
    if (s.tray.length < 6) {
      for (const t of open) if (inTray(s, t.kind) < 2) go(rules.pick(s, t.uid), [...taps, t.uid]);
      return;
    }
    const right = open.filter((t) => inTray(s, t.kind) === 2);
    const wrong = open.filter((t) => inTray(s, t.kind) === 1);
    if (right.length === 1 && wrong.length > 0)
      found.push({ taps, right: right[0].uid, wrong: wrong[0].uid, state: s });
  };
  go(start, []);
  return found;
}

// A real tight spot from this board: the taps that lead into it, the tile that saves it, one that
// loses it, and the taps that clear the rest.
export function tightSpot(rules, start) {
  let best = null;
  for (const spot of tightTrays(rules, start)) {
    const saved = rules.pick(spot.state, spot.right);
    const rest = finish(rules, saved);
    if (rest === null) continue;
    const wait = longestWait(rules, saved, rest);
    if (best === null || wait < best.wait) best = { ...spot, rest, wait };
    if (best.wait <= 2) break;
  }
  if (best === null) throw new Error('No tight spot on this board');
  return best;
}
