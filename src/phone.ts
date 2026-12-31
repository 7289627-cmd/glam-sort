import type { CgAction, CgFxEvent, CgState } from './core/cg-types';
import { carryOverOldSave } from './platform/carry-over';
import * as sdk from './platform/sdk';
import { resetCollector } from './view/collector';
import { endSeason } from './view/season';

/*
 * What only the iPhone and Android apps need on top of the shared edition. Every use sits behind
 * VITE_PORTAL === 'mobile', so none of it reaches the CrazyGames or itch builds.
 */
type PhoneRt = { readonly state: CgState; readonly uiRoot: HTMLElement; dirty: boolean };

/** Sent by MainActivity.java. If nobody takes it, Android leaves the app, as version 1.0 did. */
const BACK_EVENT = 'glam:back';

function backAction(s: CgState): CgAction | null {
  if (s.adPlaying) return null;
  if (s.modal.kind === 'pause') return { type: 'openModal', kind: 'none' };
  return s.tab === 'play' ? null : { type: 'switchTab', tab: 'play' };
}

function showAdState(rt: PhoneRt): void {
  document.documentElement.dataset['privacy'] = sdk.hasPrivacyOptions() ? 'options' : 'none';
  rt.dirty = true;
}

/** Stage names are written once, so ending the season draws the whole page again. */
function dropWinter(rt: PhoneRt): void {
  if (document.hidden || !endSeason()) return;
  resetCollector(rt.uiRoot);
  rt.uiRoot.replaceChildren();
  rt.dirty = true;
}

/** Nothing taken from the new board yet. An ad that loads late must not cover a board already in play. */
export const isFreshBoard = (s: CgState): boolean =>
  s.tab === 'play' && s.modal.kind === 'none' && s.cleared === 0 && s.tray.length === 0;

/**
 * A light touch in the hand at every match, a stronger one for a cleared stage or a new piece. It goes with the SFX
 * switch: the sound button only takes the sound away, and many people play that way.
 */
export function feelFx(fx: readonly CgFxEvent[], s: CgState): void {
  const win = fx.some((e) => e.kind === 'waveClear' || e.kind === 'upgrade');
  if (s.save.effectsOff || !(win || fx.some((e) => e.kind === 'pop'))) return;
  void import('./platform/buzz').then((phone) => phone.buzz(win ? 'win' : 'match'));
}

/** Before the save is read and anything is drawn. */
export function openPhone(): void {
  endSeason();
  carryOverOldSave(sdk.readLocal, sdk.writeLocal);
}

/** Called when the board is on screen, so the tracking question and the consent form come on top of it. */
export function startPhone(rt: PhoneRt, dispatch: (a: CgAction) => void): void {
  const nothing = (): void => undefined;
  void sdk.initSdk(nothing, nothing).then(() => showAdState(rt));
  rt.uiRoot.addEventListener('click', (e) => {
    const el = e.target instanceof Element ? e.target.closest('[data-act="privacyOptions"]') : null;
    if (el) void sdk.showPrivacyOptions().then(() => showAdState(rt));
  });
  window.addEventListener(BACK_EVENT, (e) => {
    const action = backAction(rt.state);
    if (!action) return;
    e.preventDefault();
    dispatch(action);
  });
  document.addEventListener('visibilitychange', () => dropWinter(rt));
}
