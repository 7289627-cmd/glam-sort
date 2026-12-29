import { joinSaves, oneAccount, unstarted } from '../core/cg-join';
import { packBoards, unpackBoards } from '../core/cg-keep';
import type { CgSave, CgState } from '../core/cg-types';
import { BOARDS_KEY, CG_SAVE_KEY, defaultCgSave, loadCgSave } from './cg-save';
import * as sdk from './sdk';

/*
 * Every save goes to this device and to the portal, so the game can open with real progress when the portal is
 * slow or silent. How two copies become one is in cg-join.ts.
 * - Nothing is written to the portal until its own copy has been read and joined. A failed read is tried again
 *   a few times, and before every save.
 * - BASE_KEY holds the last copy both sides had. What this device has beyond it was won while the portal was away.
 * - The device save and BASE_KEY only mean something together. If one of them can't be stored, BASE_KEY goes.
 * - A portal with nothing in it takes over what this device has. A game that was never played is not written, in case
 *   the portal only seemed empty.
 * - So two pages that were both opened on a new account each give it a tag (see cg-join.ts), and the later one writes
 *   over the earlier one. What was won stays: on one day the tags are one account, and a portal save in which nobody
 *   won anything never replaces what this device has.
 * - Other open tabs write to the same two stores. So each store is read again before every save, and when its text
 *   is no longer what this tab last saw there, the two are joined first.
 */
const BASE_KEY = 'glam_sort_cg_base_v9';
const RETRY_MS = [1000, 4000, 15000];
let base = defaultCgSave();
/** What this tab last read or wrote in each store. undefined: nothing yet. */
let portalText: string | null | undefined;
let deviceText: string | null = null;
let baseText: string | null = null;
let boardsText: string | null = null;
/** The last copy this tab had in common with the device save. */
let shared = defaultCgSave();
let seen = false;
let tries = 0;
let timer = 0;
let again: () => void = () => undefined;

/** Two devices that find the same old save without a tag must give it the same name. */
const nameOf = (raw: string): string =>
  Array.from(raw)
    .reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7)
    .toString(36);
const newTag = (): string => `${Math.random().toString(36).slice(2)}-${Math.floor(Date.now() / 60_000).toString(36)}`;

function writeDevice(save: CgSave): boolean {
  const text = JSON.stringify(save);
  if (!sdk.writeLocal(CG_SAVE_KEY, text)) return false;
  [deviceText, shared] = [text, save];
  const last = JSON.stringify(base);
  if (sdk.writeLocal(BASE_KEY, last)) baseText = last;
  else sdk.dropLocal(BASE_KEY);
  return true;
}

/** Takes in what another tab stored on this device since. A copy of another account is left alone, and so is one
 * that has gone backwards: it is damaged, or an older version of the game wrote it. */
export function takeNewerSave(now: CgSave): CgSave {
  const raw = sdk.readLocal(CG_SAVE_KEY);
  if (raw === null || raw === deviceText) return now;
  deviceText = raw;
  const found = loadCgSave(() => raw);
  const stored = found.tag === '' ? { ...found, tag: now.tag } : found;
  const foreign = now.tag !== '' && !oneAccount(stored.tag, now.tag);
  if (foreign || stored.totalStarsEarned < shared.totalStarsEarned) return now;
  const joined = joinSaves({ base: shared, now, portal: stored });
  shared = stored;
  return joined;
}

/** Another tab may have reached the portal when this one could not, so BASE_KEY is read again too. */
function catchUp(now: CgSave): CgSave {
  const save = takeNewerSave(now);
  const raw = sdk.readLocal(BASE_KEY);
  if (raw === null || raw === baseText) return save;
  baseText = raw;
  const last = loadCgSave(() => raw);
  if (last.tag === save.tag) base = last;
  return save;
}

function storeBoth(save: CgSave): CgSave {
  const named = save.tag === '' ? { ...save, tag: newTag() } : save;
  const text = JSON.stringify(named);
  const inPortal = sdk.writePortal(CG_SAVE_KEY, text);
  if (inPortal) [base, portalText] = [named, text];
  const kept = inPortal ? named : save;
  if (!writeDevice(kept) && inPortal) {
    // The device copy is out of date and the portal has all of it, so it must not be added again.
    sdk.dropLocal(BASE_KEY);
    sdk.dropLocal(CG_SAVE_KEY);
    writeDevice(named);
  }
  return kept;
}

/** An SDK that has not arrived yet is not a failed read: initSdk tells the game when it does. */
function tryLater(): void {
  const wait = RETRY_MS[tries];
  if (wait === undefined || !sdk.hasPortalStore()) return;
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    tries += 1;
    if (!seen) again();
  }, wait);
}

const unplayed = (save: CgSave): boolean => JSON.stringify(save) === JSON.stringify(defaultCgSave());
const nothingWon = (save: CgSave): boolean => save.totalStarsEarned === 0 && save.unlockedStage === 1;

function joinPortal(now: CgSave, raw: string | null): CgSave {
  const found = loadCgSave(() => raw);
  if (raw === null || unplayed(found)) return now;
  const own = found.tag === '' ? nameOf(raw) : found.tag;
  const portal = { ...found, tag: nothingWon(found) && now.tag !== '' ? now.tag : own };
  const joined = joinSaves({ base, now, portal });
  // An SDK may show the save as it was when this tab opened. What was shared after that stays shared.
  if (portal.tag !== base.tag || portal.totalStarsEarned >= base.totalStarsEarned) base = portal;
  return joined;
}

function readPortal(): string | null | undefined {
  const raw = sdk.readPortal(CG_SAVE_KEY);
  seen = raw !== undefined;
  if (!seen) tryLater();
  return raw;
}

/** Joins what the stores have with the copy in play. While the portal can't be read the copy in play stays. */
export function bringInPortal(was: CgSave): CgSave {
  const now = catchUp(was);
  const raw = readPortal();
  if (raw === null && unplayed(now)) return now;
  return raw === undefined || raw === portalText ? now : storeBoth(joinPortal(now, raw));
}

/** Stores the save and returns the one to play on with: something newer may have been in one of the stores. */
export function keepCgSave(save: CgSave): CgSave {
  const now = catchUp(save);
  const raw = readPortal();
  if (raw !== undefined) return storeBoth(raw === portalText ? now : joinPortal(now, raw));
  writeDevice(now);
  return now;
}

/** `retry` runs when it is time to try the portal again; it should call bringInPortal with the copy in play. */
export function openCgSave(retry: () => void = () => undefined): CgSave {
  again = retry;
  tries = 0;
  portalText = undefined;
  deviceText = sdk.readLocal(CG_SAVE_KEY);
  const now = loadCgSave(() => deviceText);
  shared = now;
  baseText = sdk.readLocal(BASE_KEY);
  base = now.tag === '' ? defaultCgSave() : loadCgSave(() => baseText);
  return bringInPortal(now);
}

/** With no room left an old copy must not stay either: it would bring back tiles that are gone. */
export function keepCgBoards(s: CgState): void {
  const text = packBoards(s);
  boardsText = sdk.writeLocal(BOARDS_KEY, text) ? text : null;
  if (boardsText === null) sdk.dropLocal(BOARDS_KEY);
  if (sdk.portalKeepsBoards()) sdk.writePortal(BOARDS_KEY, text);
}
/** From this device, or else from a portal that keeps boards because this device forgets them. */
export function openCgBoards(save: CgSave, today: string): CgState | null {
  boardsText = sdk.readLocal(BOARDS_KEY);
  const far = sdk.portalKeepsBoards() ? sdk.readPortal(BOARDS_KEY) : null;
  return unpackBoards(boardsText, save, today) ?? unpackBoards(far ?? null, save, today);
}
/** The boards another tab left since, if this tab has done nothing on its own that they would replace. */
export function takeNewerBoards(s: CgState): CgState {
  if (sdk.readLocal(BOARDS_KEY) === boardsText || !unstarted(s)) return s;
  const found = openCgBoards(s.save, s.today);
  if (!found) return s;
  const { tab, modal, adPlaying, adCooldown } = s;
  // A card that waits on the board comes to the front. Otherwise the page the player is on stays.
  return found.modal.kind === 'none'
    ? { ...found, tab, modal, adPlaying, adCooldown }
    : { ...found, adPlaying, adCooldown };
}
