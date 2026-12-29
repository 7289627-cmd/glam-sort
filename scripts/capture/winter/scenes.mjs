import { solution, tightSpot } from './plan.mjs';

// Every scene is real play on boards the game dealt: real taps, real rewards, real speed.
// Anything a scene needs first (earlier matches, stage 2) is also played, just off camera.

async function tap(game, uids, gap) {
  for (const uid of uids) {
    const taken = await game.page.evaluate((id) => {
      const { document, PointerEvent } = globalThis;
      const face = document.querySelector(`[data-tile="${id}"]:enabled .cg-tile-face`);
      const { x, y, width, height } = face?.getBoundingClientRect() ?? {};
      // The game needs the place of the tap: twice on one spot counts as a slip of the finger.
      const at = { clientX: x + width / 2, clientY: y + height / 2 };
      face?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, isPrimary: true, ...at }));
      return face !== null && globalThis.__CG_QA__.state().tiles.every((t) => t.uid !== id);
    }, uid);
    if (!taken) throw new Error(`The game refused the tap on tile ${uid}`);
    await game.run(gap);
  }
}

async function press(game, selector) {
  const pressed = await game.page.evaluate((sel) => {
    const button = globalThis.document.querySelector(`${sel}:enabled`);
    button?.click();
    return button !== null;
  }, selector);
  if (!pressed) throw new Error(`No button to press: ${selector}`);
}

const NEXT_STAGE = '[data-act="nextStage"]';
const DECORATE = '.modal-backdrop [data-arg="boutique"]';
const buy = (id) => `[data-station="${id}"]`;

async function play(game, from, to, gap) {
  await tap(game, solution(await game.state()).slice(from, to), gap);
}

// CrazyGames preview, after the cover: clear stage 1, light the chandelier, crack ice on stage 3.
export async function preview(game) {
  await game.action();
  await game.run(500);
  await play(game, 0, 3, 300);
  await play(game, 0, undefined, 233);
  await game.run(2650);
  await press(game, DECORATE);
  await game.run(800);
  await press(game, buy('chandelier'));
  await game.run(2200);
  await game.cut();

  await press(game, '[data-cg-tab="play"]');
  await game.run(1000);
  await play(game, 0, undefined, 233);
  await game.run(2000);
  await press(game, NEXT_STAGE);
  await game.run(300);
  await game.action();
  await game.run(900);
  await play(game, 0, 12, 240);
  await game.run(700);
  await game.cut();
}

export async function oneSlotLeft(game, rules) {
  await play(game, 0, 6, 300);
  const spot = tightSpot(rules, await game.state());
  await tap(game, spot.taps.slice(0, 4), 300);
  await game.run(500);
  await game.action();
  await game.run(300);
  await tap(game, spot.taps.slice(4), 600);
  await game.run(1900);
  await tap(game, [spot.right], 900);
  await tap(game, spot.rest, 320);
  await game.run(3300);
  await game.cut();
}

export async function cleanSweep(game) {
  await play(game, 0, 18, 300);
  await game.run(600);
  await game.action();
  await game.run(700);
  await play(game, 0, undefined, 560);
  await game.run(3300);
  await press(game, NEXT_STAGE);
  await game.run(1500);
  await game.cut();
}

export async function snowyBoutique(game) {
  await play(game, 0, 21, 300);
  await game.run(600);
  await game.action();
  await game.run(400);
  await play(game, 0, undefined, 380);
  await game.run(2700);
  await press(game, DECORATE);
  await game.run(1000);
  await press(game, buy('chandelier'));
  await game.run(2100);
  await press(game, buy('espresso'));
  await game.run(2600);
  await game.cut();
}

export async function honestFail(game, rules) {
  await play(game, 0, 9, 300);
  const spot = tightSpot(rules, await game.state());
  await tap(game, spot.taps.slice(0, 5), 300);
  await game.run(500);
  await game.action();
  await game.run(300);
  await tap(game, spot.taps.slice(5), 1100);
  await tap(game, [spot.wrong], 1900);
  await press(game, '[data-act="giveUp"]');
  await game.run(900);
  await press(game, '[data-act="restart"]');
  await game.run(800);
  await play(game, 0, undefined, 200);
  await game.run(2700);
  await game.cut();
}
