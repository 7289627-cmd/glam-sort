/*
 * The card at the end of a stage opens where the player was just tapping tiles, so its buttons sleep at first, and
 * again when another card takes its place at a tap. They look faded for that long. All times count from when the card
 * could be seen: the first time it opens, the picture can stand still for a second, and one frame never counts for
 * more than FRAME_MS.
 */
/** As long as the shop takes a second tap for a slip of the finger (BOOSTER_MS), so a button that looks ready is. */
const SLEEP_MS = 500;
/** Taps that keep coming keep the buttons asleep this much longer. */
const AFTER_TAP_MS = 500;
/** From here on, pressing the same button again is meant, however fast the player clicks, and wakes it. */
const MEANT_MS = 1500;
const FRAME_MS = 50;

// Sleeping buttons get no taps themselves, so the one under the finger is found by its place.
const buttonAt = (card: Element, x: number, y: number): Element | null =>
  [...card.querySelectorAll('.cta-btn')].find((el) => {
    const r = el.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }) ?? null;

export function lullCard(layer: HTMLElement): void {
  const cover = layer.firstElementChild;
  const card = layer.querySelector('.card');
  if (!cover || !card) return;
  let [seen, wakeAt, wokeAt] = [0, SLEEP_MS, Infinity];
  let last = NaN;
  let aim: Element | null = null;
  let early = true;
  const wake = (at: number): void => {
    wokeAt = at;
    card.classList.remove('asleep');
  };
  const frame = (now: number): void => {
    if (wokeAt < Infinity || !card.isConnected) return;
    if (now > last) seen += Math.min(FRAME_MS, now - last);
    last = now;
    if (seen >= wakeAt) wake(performance.now());
    else requestAnimationFrame(frame);
  };
  card.classList.add('asleep');
  requestAnimationFrame(frame);

  const press = (e: PointerEvent): void => {
    // The time of the finger counts, not the time a busy page got round to it.
    early = e.timeStamp < wokeAt;
    if (!early) return;
    wakeAt = Math.max(wakeAt, seen + AFTER_TAP_MS);
    const on = buttonAt(card, e.clientX, e.clientY);
    if (on && on === aim && seen >= MEANT_MS) wake(e.timeStamp);
    aim = on;
  };
  cover.addEventListener('pointerdown', (e) => {
    if (e instanceof PointerEvent && e.isPrimary) press(e);
  });
  cover.addEventListener(
    'click',
    (e) => {
      const byFinger = e instanceof MouseEvent && e.detail > 0;
      if (wokeAt === Infinity || (early && byFinger)) e.stopPropagation();
    },
    true,
  );
}
