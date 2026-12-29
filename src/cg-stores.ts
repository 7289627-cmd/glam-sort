import { initCgGame, stepCg } from './core/cg-engine';
import type { CgAction, CgSave, CgState } from './core/cg-types';
import {
  bringInPortal,
  keepCgBoards,
  openCgBoards,
  openCgSave,
  takeNewerBoards,
  takeNewerSave,
} from './platform/cg-sync';
import * as sfx from './view/sound';

/** The part of the running game that a save from another tab or device can change. */
type Running = { state: CgState; dirty: boolean; lastBoardSig: string; shownScore: number };

export const utcDayKey = (): string => new Date().toISOString().slice(0, 10);
export const boardSig = (s: CgState): string => `${s.mode}:${s.spec.wave}:${s.save.runs}`;

/** The boards as they were left, if this player left any, or else a fresh stage. */
export function openGame(joinPortal: () => void): CgState {
  const [save, today] = [openCgSave(joinPortal), utcDayKey()];
  return openCgBoards(save, today) ?? initCgGame(save, today);
}

/** Plays on with a save that may hold more. True if the board had to make way; a board in play never does. */
export function playOn(rt: Running, save: CgSave): boolean {
  const before = rt.state;
  if (save === before.save) return false;
  rt.state = stepCg(before, { type: 'adoptSave', save }).state;
  const stays = rt.state.tiles === before.tiles;
  if (stays && rt.lastBoardSig === boardSig(before)) rt.lastBoardSig = boardSig(rt.state);
  sfx.setMix(save);
  rt.dirty = true;
  return !stays;
}

export const lookForNewer = (rt: Running): boolean => playOn(rt, takeNewerSave(rt.state.save));

/** This tab came to the front, or the portal answered: takes in what is newer before anything is written. */
export function joinStores(rt: Running): void {
  playOn(rt, bringInPortal(rt.state.save));
  const board = takeNewerBoards(rt.state);
  if (board !== rt.state) [rt.state, rt.shownScore, rt.dirty] = [board, board.score, true];
  keepCgBoards(rt.state);
}

// Every move starts from the newest save, so two tabs can't spend the same stars. A tap can't land on a new board.
export const boardGone = (rt: Running, a: CgAction): boolean =>
  a.type !== 'tick' && lookForNewer(rt) && a.type === 'pick';
