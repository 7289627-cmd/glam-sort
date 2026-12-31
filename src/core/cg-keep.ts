import { cgEarlierLayout, DAILY_LAYOUT } from './cg-layouts';
import { handleNextStage } from './cg-navigation';
import { cgLayoutFor, cgSpecOn, loadCgBoard, lostModal, makeFailModal } from './cg-stage';
import type { CgMode, CgSave, CgState } from './cg-types';
import { COMBO_WINDOW } from './engine';
import type { LayoutDef } from './layouts';
import { ITEM_POOL } from './levels';
import { findTriple, TRAY_MAX } from './pick-rules';
import type { Charges, Tile, TrayItem } from './types';

/*
 * The boards in play as text, so a reload brings them back as they were, a Tray Full card included.
 * The text is checked piece by piece on the way in. Anything that does not add up means a fresh stage.
 */
const COUNTS = ['score', 'runBestStart', 'tierIndex', 'combo', 'cleared', 'revivesLeft', 'seed', 'nextUid'] as const;
const FLAGS = ['beatBestThisRun', 'pendingClear', 'over'] as const;
type Kept = Readonly<
  Record<(typeof COUNTS)[number] | 'comboLeft' | 'wave', number> &
    Record<(typeof FLAGS)[number], boolean> &
    Record<'charges' | 'won' | 'bank', Charges>
> & {
  readonly mode: CgMode;
  readonly dayKey: string;
  readonly tiles: readonly Tile[];
  readonly tray: readonly TrayItem[];
  /** Not in boards kept before December 25, 2026. */
  readonly stageFrom?: number;
  /** The layout it was dealt on. Not in boards kept before December 30, 2026: their daily always had the first picture. */
  readonly picture?: string;
};
type Pos = Readonly<{ uid: number; kind: string; x: number; y: number; z: number }>;

const keep = (s: CgState): Kept => ({
  mode: s.mode,
  dayKey: s.dayKey,
  wave: s.spec.wave,
  picture: s.spec.layoutId,
  tiles: s.tiles,
  tray: s.tray,
  charges: s.charges,
  won: s.won,
  bank: s.save.bonus,
  score: s.score,
  stageFrom: s.stageFrom,
  runBestStart: s.runBestStart,
  beatBestThisRun: s.beatBestThisRun,
  tierIndex: s.tierIndex,
  combo: s.combo,
  comboLeft: s.comboLeft,
  cleared: s.cleared,
  revivesLeft: s.revivesLeft,
  pendingClear: s.pendingClear,
  over: s.modal.kind === 'gameover',
  seed: s.seed,
  nextUid: s.nextUid,
});
export const packBoards = (s: CgState): string =>
  JSON.stringify({ tag: s.save.tag, board: keep(s), parked: s.parked && keep(s.parked) });

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null;
const isCount = (v: unknown): boolean => Number.isInteger(v) && Number(v) >= 0 && Number(v) < 2 ** 32;
const counts = (v: unknown, keys: readonly string[]): boolean => isRec(v) && keys.every((k) => isCount(v[k]));
const isKind = (v: Rec): boolean => ITEM_POOL.some((k) => k === v['kind']);
const isTile = (v: unknown): v is Tile =>
  isRec(v) &&
  isKind(v) &&
  counts(v, ['uid', 'x', 'y', 'z']) &&
  typeof v['ice'] === 'boolean' &&
  typeof v['mystery'] === 'boolean';
const isTrayItem = (v: unknown): v is TrayItem =>
  isRec(v) && isKind(v) && counts(v, ['uid', 'originX', 'originY', 'originZ', 'pickSeq']);
const listOf = (v: unknown, test: (item: unknown) => boolean): boolean => Array.isArray(v) && v.every(test);

const hasPieces = (v: Rec): boolean => listOf(v['tiles'], isTile) && listOf(v['tray'], isTrayItem);
const hasTimes = (v: Rec): boolean => typeof v['dayKey'] === 'string' && typeof v['comboLeft'] === 'number';
const isKept = (v: unknown): v is Kept =>
  isRec(v) &&
  (v['mode'] === 'journey' || v['mode'] === 'daily') &&
  counts({ stageFrom: 0, ...v }, [...COUNTS, 'wave', 'stageFrom']) &&
  FLAGS.every((k) => typeof v[k] === 'boolean') &&
  ['charges', 'won', 'bank'].every((k) => counts(v[k], ['undo', 'magnet', 'shuffle'])) &&
  hasTimes(v) &&
  hasPieces(v);

const pieces = (k: Kept): readonly Pos[] => [
  ...k.tiles,
  ...k.tray.map((t) => ({ uid: t.uid, kind: t.kind, x: t.originX, y: t.originY, z: t.originZ })),
];
const inThrees = (all: readonly Pos[]): boolean =>
  ITEM_POOL.every((kind) => all.filter((p) => p.kind === kind).length % 3 === 0);

/** Every piece sits on its own place of this stage, and what is missing was matched away. */
function piecesFit(k: Kept, { slots }: LayoutDef): boolean {
  const all = pieces(k);
  const places = new Set(slots.map((p) => [p.x, p.y, p.z].join()));
  return (
    all.length + k.cleared * 3 === slots.length &&
    all.every((p) => p.uid < k.nextUid && places.delete([p.x, p.y, p.z].join())) &&
    new Set(all.map((p) => p.uid)).size === all.length &&
    inThrees(all) &&
    k.pendingClear === (all.length === 0)
  );
}
/** The layout this board was dealt on. One begun before the stage got a new picture is played to its end. */
function homeOf(k: Kept): LayoutDef | undefined {
  const now = cgLayoutFor(k.wave, k.mode, k.dayKey);
  const before = k.mode === 'daily' ? DAILY_LAYOUT : cgEarlierLayout(k.wave);
  // The last few pieces can fit two pictures, so the name decides, and without one a daily is an old one.
  const either = k.mode === 'daily' && k.picture === undefined ? [before, now] : [now, before];
  return either.find((l) => (k.picture ?? l.id) === l.id && piecesFit(k, l));
}
const waveFits = (k: Kept, save: CgSave): boolean =>
  k.wave >= 1 && k.wave <= (k.mode === 'daily' ? 1 : save.unlockedStage);
const trayFits = (k: Kept): boolean =>
  findTriple(k.tray) === null && (k.over ? k.tray.length === TRAY_MAX : k.tray.length <= TRAY_MAX);
const inRange = (k: Kept): boolean =>
  k.revivesLeft <= 1 && k.tierIndex < 1000 && k.comboLeft >= 0 && k.comboLeft <= COMBO_WINDOW;
const fits = (k: Kept, save: CgSave): boolean => waveFits(k, save) && trayFits(k) && inRange(k) && !!homeOf(k);

function modalOf(k: Kept, s: CgState): CgState['modal'] {
  if (k.tray.length < TRAY_MAX) return { kind: 'none' };
  return k.over ? lostModal(s) : makeFailModal(s);
}

// Nothing was done here yet and the player is further along by now, for instance after playing on another device.
const outgrown = (k: Kept, save: CgSave): boolean =>
  k.mode === 'journey' && k.wave < save.unlockedStage && k.tray.length + k.cleared + k.score + k.tierIndex === 0;

/** A board begun before its stage got a new picture stays as it is. One nobody touched is dealt as the new picture. */
function earlierHome(k: Kept, { tiles, nextUid }: CgState): Partial<CgState> {
  const now = cgLayoutFor(k.wave, k.mode, k.dayKey);
  const home = homeOf(k) ?? now;
  const spec = cgSpecOn(home, k.wave, k.mode);
  if (home === now) return {};
  return k.tray.length + k.cleared > 0 ? { spec, totalTriples: spec.triples } : { tiles, nextUid };
}

/** A board kept before December 25, 2026 does not say what its stage began with. Then only what is won from here on counts. */
const stageStart = (k: Kept): number => k.stageFrom ?? (k.mode === 'journey' && k.wave > 1 ? k.score : 0);

function restore(k: Kept, save: CgSave, today: string): CgState {
  if (outgrown(k, save))
    return loadCgBoard(save, { stage: save.unlockedStage, mode: 'journey', dayKey: today, seed: k.seed });
  const { mode, wave, over, bank, picture: _picture, ...rest } = k;
  const charge = (id: keyof Charges): number => Math.max(0, k.charges[id] + save.bonus[id] - bank[id]);
  const fresh = loadCgBoard(save, { stage: wave, mode, dayKey: today, seed: k.seed });
  const s: CgState = {
    ...fresh,
    ...rest,
    ...earlierHome(k, fresh),
    stageFrom: stageStart(k),
    dayKey: today,
    charges: { undo: charge('undo'), magnet: charge('magnet'), shuffle: charge('shuffle') },
    runBestStart: save.bestScore > k.score ? save.bestScore : k.runBestStart,
  };
  return { ...s, modal: modalOf({ ...k, over }, s) };
}

const read = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

// The page was closed on the card of a cleared stage. The game opens on the highest stage, as it always does.
const afterClear = (s: CgState): CgState =>
  handleNextStage({ ...s, spec: { ...s.spec, wave: Math.max(s.spec.wave, s.save.unlockedStage - 1) } }).state;

/** Both boards if both are sound, otherwise none. They belong to this player, or were played before one was known. */
function soundBoards(file: unknown, save: CgSave): readonly Kept[] {
  if (!isRec(file) || !['', save.tag].some((tag) => tag === file['tag'])) return [];
  const parts = [file['board'], file['parked']].slice(0, file['parked'] === null ? 1 : 2);
  const boards = parts.filter(isKept).filter((k) => fits(k, save));
  const modes = new Set(boards.map((k) => k.mode));
  return modes.size === parts.length ? boards : [];
}

/** The kept boards of this player, or null when there are none to be trusted. */
export function unpackBoards(text: string | null, save: CgSave, today: string): CgState | null {
  const boards = soundBoards(text === null ? null : read(text), save);
  // Yesterday's daily is over, but the stage that waited behind it still counts.
  const [first, second] = boards.filter((k) => k.mode === 'journey' || k.dayKey === today);
  if (!first) return null;
  const s = { ...restore(first, save, today), parked: second ? restore(second, save, today) : null };
  return s.pendingClear ? afterClear(s) : s;
}
