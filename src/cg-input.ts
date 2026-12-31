import { isCgActivePlay } from './core/cg-engine';
import type { CgAction, CgState } from './core/cg-types';
import { blockedUidSet } from './core/layouts';
import type { BoosterId } from './core/types';
import { boardCameUp, landedBelow, tookTile, tooFresh } from './double-tap';
import type { Tap } from './double-tap';
import * as sdk from './platform/sdk';
import { hush, showWhyNot } from './view/not-yet';
import { cardComing } from './view/collector';
import * as sfx from './view/sound';

export type CgInput = Readonly<{
  root: HTMLElement;
  state: () => CgState;
  dispatch: (a: CgAction) => void;
  acts: Readonly<Record<string, (el: HTMLElement) => void>>;
  boosterKey: (id: BoosterId) => void;
}>;

const KEY_BOOSTER: Readonly<Record<string, BoosterId>> = { z: 'undo', m: 'magnet', s: 'shuffle' };
const actOf = (e: Event): HTMLElement | null =>
  e.target instanceof Element ? e.target.closest<HTMLElement>('[data-act]') : null;

const holds = (r: DOMRect, x: number, y: number): boolean => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

// Asks the page what lies here, because Chrome hands a wide fingertip on a covered tile to the open tile beside it.
const openAt = (x: number, y: number): HTMLButtonElement | null | undefined =>
  document.elementFromPoint(x, y)?.closest<HTMLButtonElement>('[data-tile]:enabled');

// The tile seen at this point. An open one counts up to the last pixel of its picture. The others are disabled, and
// some browsers send no taps from those, so they are found by their boxes.
function tileAt(root: HTMLElement, e: PointerEvent): HTMLButtonElement | null {
  if (!(e.target instanceof Element) || e.target.closest('.cg-tabletop') === null) return null;
  const open = openAt(e.clientX, e.clientY);
  if (open) return open;
  let top: HTMLButtonElement | null = null;
  let level = -1;
  for (const el of root.querySelectorAll<HTMLButtonElement>('[data-tile]')) {
    if (!holds(el.getBoundingClientRect(), e.clientX, e.clientY)) continue;
    const z = Number(getComputedStyle(el).zIndex);
    if (z > level) [top, level] = [el, z];
  }
  return top ?? e.target.closest<HTMLButtonElement>('[data-tile]');
}

function tapTile(on: CgInput, el: HTMLButtonElement, tap: Tap): void {
  const uid = Number(el.dataset['tile']);
  const before = on.state();
  if (!isCgActivePlay(before) || tooFresh(tap.at) || landedBelow(uid, tap, el.offsetWidth * 0.4)) return;
  if (el.disabled) {
    showWhyNot(on.root, before, uid);
    return;
  }
  hush(on.root);
  tookTile(tap, blockedUidSet(before.tiles));
  on.dispatch({ type: 'pick', tileUid: uid });
}

// Every finger counts here, so two thumbs can play and a hand can rest on the edge of the screen.
function onPointerDown(on: CgInput, e: PointerEvent): void {
  if (e.button !== 0) return;
  const el = tileAt(on.root, e);
  if (!el) return;
  e.preventDefault();
  tapTile(on, el, { at: e.timeStamp, x: e.clientX, y: e.clientY });
}

const hasModifier = (e: KeyboardEvent): boolean => e.metaKey || e.ctrlKey || e.altKey;
const canPause = (s: CgState): boolean => isCgActivePlay(s) || s.modal.kind === 'pause';
/** P opens and closes the settings, and so does Escape, which also ends fullscreen. Space goes on after a clear. */
const PAUSE_KEYS = ['p', 'P', 'Escape'];
function cardKey(key: string, s: CgState): CgAction | null {
  if (PAUSE_KEYS.includes(key) && canPause(s))
    return { type: 'openModal', kind: s.modal.kind === 'pause' ? 'none' : 'pause' };
  return key === ' ' && s.modal.kind === 'clear' ? { type: 'nextStage' } : null;
}
function onKey(on: CgInput, e: KeyboardEvent): void {
  if (hasModifier(e)) return;
  const action = e.repeat ? null : cardKey(e.key, on.state());
  if (action) {
    if (e.key === ' ') e.preventDefault();
    on.dispatch(action);
    return;
  }
  const id = e.repeat ? undefined : KEY_BOOSTER[e.key.toLowerCase()];
  if (id !== undefined) on.boosterKey(id);
}

const LEAVES: readonly string[] = ['switchTab', 'startDaily', 'startStage'];
const ignored = (act: string, at: number): boolean =>
  act === 'pick' || (act === 'booster' && tooFresh(at)) || (LEAVES.includes(act) && cardComing());
function pressButton(on: CgInput, el: HTMLElement, at: number): void {
  const act = el.dataset['act'] ?? 'pick';
  if (ignored(act, at)) return;
  sfx.unlockAudio();
  if (act !== 'booster') sfx.playUiClick();
  const covered = !isCgActivePlay(on.state());
  on.acts[act]?.(el);
  if (covered && isCgActivePlay(on.state())) boardCameUp(at);
}

/** An iPhone only lets sound start when a finger lifts. A tile is gone from the page by then and its touch no longer
 * reaches anything around it, so whatever was touched listens itself. */
function wakeSound(e: PointerEvent): void {
  sfx.unlockAudio();
  for (const lift of ['pointerup', 'touchend']) e.target?.addEventListener(lift, sfx.unlockAudio, { once: true });
}

export function bindCgInput(on: CgInput): void {
  // What the finger went down on. A card can open under it, and lifting the finger there must not press anything.
  let pressed: HTMLElement | null | undefined;
  on.root.addEventListener('pointerdown', (e) => {
    wakeSound(e);
    sdk.tapDuringAd();
    if (e.isPrimary) pressed = actOf(e);
    onPointerDown(on, e);
  });
  on.root.addEventListener('pointerup', () => sfx.unlockAudio());
  on.root.addEventListener('click', (e) => {
    const el = actOf(e);
    // A click from the keyboard has no press before it and counts.
    const elsewhere = e.detail > 0 && pressed !== undefined && pressed !== el;
    pressed = undefined;
    if (el && !elsewhere) pressButton(on, el, e.timeStamp);
  });
  window.addEventListener('keydown', (e) => onKey(on, e));
}
