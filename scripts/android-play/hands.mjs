// Plays a board and gets rid of what Google puts on top of it.
import { front, nap, nodes, say, sh, shot } from './phone.mjs';
import { look, tap, until } from './page.mjs';

export const inAd = () => front().includes('AdActivity');

const held = new Map();
const have = (name) => held.get(name) ?? 0;
function openKinds(tiles) {
  const kinds = new Map();
  for (const t of tiles) if (t.name !== 'mystery') kinds.set(t.name, [...(kinds.get(t.name) ?? []), t]);
  return kinds;
}
/** What finishes a set of three comes first, then what has the most copies. */
export function wise(tiles) {
  const kinds = openKinds(tiles);
  const worth = (n) => (kinds.get(n).length + have(n) >= 3 ? 100 : 0) + have(n) * 10 + kinds.get(n).length;
  const [best] = [...kinds.keys()].sort((a, b) => worth(b) - worth(a));
  return kinds.get(best)?.[0] ?? tiles[0];
}
/** Never three of a kind, so the tray fills up. */
export function clumsy(tiles) {
  const kinds = openKinds(tiles);
  const [next] = [...kinds.keys()].filter((n) => have(n) < 2).sort((a, b) => have(a) - have(b));
  return kinds.get(next)?.[0] ?? tiles[0];
}
export async function take(tile) {
  await tap(tile);
  const gone = await until((s) => s.card !== '' || !s.tiles.some((t) => t.uid === tile.uid), 15);
  if (gone) held.set(tile.name, (have(tile.name) + 1) % 3);
  return gone !== null;
}

/** One tap. Gives 1 if the game did not answer it. */
async function step(s, choose) {
  if (s.tiles.length > 0) return (await take(choose(s.tiles))) ? 0 : 1;
  await nap(1000);
  return 0;
}
/** Taps tiles until a card comes up: the stage is cleared, or the tray is full. */
export async function playStage(choose = wise) {
  held.clear();
  await until((s) => s.tiles.length > 0 && s.card === '', 20);
  await nap(1800);
  let missed = 0;
  for (let i = 0; i < 160 && missed < 6; i += 1) {
    const s = await look();
    if (s.card !== '') {
      // A card takes no taps while it still comes in, so that a quick finger can't press what it has not seen.
      await nap(2000);
      return s;
    }
    missed += await step(s, choose);
    if (i === 4) shot(`${s.stage.replace(/\W+/g, '-')}-in-play`);
  }
  throw Error(`The stage never ended, and ${missed} taps did nothing`);
}

const NO = /^(do not consent|reject all|decline|opt out|confirm|continue)$/i;
export async function answerConsent() {
  for (let i = 0; i < 5; i += 1) {
    const no = nodes().find((n) => NO.test(n.text));
    if (no) {
      say(`      Google's form is on screen, answered with: ${no.text}`);
      shot('google-form');
      sh(`input tap ${no.x} ${no.y}`);
      await nap(4000);
      return;
    }
    await nap(3000);
  }
  say('      No consent form in this place');
}

export async function adComes(seconds) {
  for (let i = 0; i < seconds; i += 1) {
    if (inAd()) return true;
    await nap(1000);
  }
  return false;
}
const isClose = (n) =>
  /^(close|interstitial close button|close ad|skip ad|skip|x)$/i.test(n.text) || /close/i.test(n.id);
/** Only closes the test ad, never taps on it. */
export async function leaveAd(name) {
  await nap(6000);
  shot(`${name}-ad`);
  const end = Date.now() + 100_000;
  let seen = '';
  while (inAd() && Date.now() < end) {
    const all = nodes();
    const words = all
      .map((n) => n.text)
      .filter(Boolean)
      .join(' | ');
    if (words !== seen) say(`      The ad says: ${words.slice(0, 200)}`);
    seen = words;
    const close = all.find(isClose);
    if (close) sh(`input tap ${close.x} ${close.y}`);
    else if (Date.now() > end - 60_000) sh('input keyevent KEYCODE_BACK');
    await nap(3000);
  }
  return !inAd();
}
