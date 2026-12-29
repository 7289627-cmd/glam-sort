/*
 * An iPhone stops the sound for a call or another app, and only starts it again while a finger lifts.
 * While it sleeps its clock stands still: everything played then would sound at once when it wakes.
 */
const FRESH_MS = 300;
const LIFTS = ['pointerup', 'touchend', 'click'] as const;
let engine: AudioContext | null = null;
let waiting: Readonly<{ play: () => void; at: number }> | null = null;

export function watchEngine(ctx: AudioContext): void {
  engine = ctx;
  ctx.addEventListener('statechange', () => {
    if (ctx.state !== 'running') return;
    const late = waiting;
    waiting = null;
    if (late && performance.now() - late.at < FRESH_MS) late.play();
  });
}

/** Plays now, or when the sound wakes in a moment. Of several that wait only the newest is kept. */
export function whenAwake(play: () => void): void {
  if (!engine || engine.state === 'running') play();
  else waiting = { play, at: performance.now() };
}

/** An iPhone also says "interrupted", after a phone call or another app. */
export function wakeEngine(): void {
  if (engine && engine.state !== 'running' && engine.state !== 'closed') void engine.resume().catch(() => undefined);
}

/** Resting the sound while the page is away, and waking it after, gets some iPhones past a silent return. */
function onVisibility(unlock: () => void, begun: () => boolean): void {
  if (!engine || !begun()) return;
  if (document.hidden) {
    void engine.suspend().catch(() => undefined);
    return;
  }
  // Asked for even if it still says "running": the rest may not have begun yet.
  void engine.resume().catch(() => undefined);
  unlock();
}

/** On the window, before any button sees the finger, so no edition and no early return can miss it. A key only wakes
 * sound that a tap has begun before, and so does coming back to the page. */
export function wakeOnLift(unlock: () => void, begun: () => boolean): void {
  for (const lift of LIFTS) window.addEventListener(lift, unlock, { capture: true, passive: true });
  window.addEventListener('keydown', () => begun() && unlock(), { capture: true });
  document.addEventListener('visibilitychange', () => onVisibility(unlock, begun));
}
