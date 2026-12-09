import { findTriple, insertGrouped, returnItemToCubbies, runBooster, setSlot } from './boosters';
import { allItems, buildBoard, levelSpec } from './levels';
import type {
  Action,
  BoosterId,
  Cubby,
  FxEvent,
  GameState,
  ItemKind,
  Row3,
  SaveState,
  SlotItem,
  Stars,
  StepResult,
} from './types';

export const TRAY_MAX = 7;
export const COMBO_WINDOW = 7.0;
export const CHARGE_MAX = 5;
const AD_COOLDOWN = 150;

const stay = (state: GameState, fx: readonly FxEvent[] = []): StepResult => ({ state, fx });

function loadBoard(save: SaveState, level: number, wave: 1 | 2 | 3, showTitle: boolean): GameState {
  const spec = levelSpec(level, wave);
  const seed = ((level * 3 + wave) * 2654435761) >>> 0;
  const [cubbies, s1, nextUid] = buildBoard(spec, seed, wave);
  return {
    save,
    spec,
    wave,
    cubbies,
    tray: [],
    score: 0,
    combo: 0,
    comboLeft: 0,
    charge: 0,
    idleSec: 0,
    cleared: 0,
    totalTriples: spec.triples,
    revived: false,
    modal: showTitle ? { kind: 'title' } : { kind: 'none' },
    adPlaying: false,
    adCooldown: 0,
    seed: s1,
    nextUid,
  };
}

export const initGame = (save: SaveState): GameState => loadBoard(save, save.level, 1, true);
export const isActivePlay = (s: GameState): boolean => s.modal.kind === 'none' && !s.adPlaying;

function isCubbyEmpty(c: Cubby): boolean {
  return c.layers.every((r) => r.every((x) => x === null));
}

function advanceCubby(c: Cubby): readonly [Cubby, boolean] {
  const front = c.layers[0];
  if (!front || front.some((x) => x !== null) || c.layers.length <= 1) return [c, false];
  return [{ ...c, layers: c.layers.slice(1) }, true];
}

function calcStars(revived: boolean, combo: number): Stars {
  if (revived) return 2;
  return combo >= 2 ? 3 : 2;
}

function applyCharge(save: SaveState, charge: number, fx: FxEvent[]): readonly [SaveState, number] {
  if (charge < CHARGE_MAX) return [save, charge];
  fx.push({ kind: 'bonusMagnet' });
  const charges = { ...save.charges, magnet: save.charges.magnet + 1 };
  return [{ ...save, charges }, charge - CHARGE_MAX];
}

function nextWave(s: GameState, fx: FxEvent[]): StepResult {
  const w: 2 | 3 = s.wave === 1 ? 2 : 3;
  const pts = 250;
  const score = s.score + pts;
  const save: SaveState = { ...s.save, bestScore: Math.max(s.save.bestScore, score), coins: s.save.coins + 25 };
  const fresh = loadBoard(save, s.spec.level, w, false);
  fx.push({ kind: 'boardClear', wave: s.wave, pts });
  return stay(
    {
      ...fresh,
      score,
      combo: s.combo,
      comboLeft: COMBO_WINDOW,
      charge: s.charge,
      revived: s.revived,
      adCooldown: s.adCooldown,
    },
    fx,
  );
}

function finishStage(s: GameState, prevBest: number, fx: FxEvent[]): StepResult {
  const stars = calcStars(s.revived, s.combo);
  const bonus = 60 + s.spec.level * 20 + stars * 15;
  const save: SaveState = {
    ...s.save,
    level: Math.max(s.save.level, s.spec.level + 1),
    bestScore: Math.max(s.save.bestScore, s.score),
    coins: s.save.coins + bonus,
  };
  fx.push({ kind: 'win' });
  return stay(
    { ...s, save, modal: { kind: 'win', stars, coins: bonus, doubled: false, isBest: s.score > prevBest } },
    fx,
  );
}

function resolveAfterMatch(s: GameState, kind: ItemKind, slots: readonly number[], fx: FxEvent[]): StepResult {
  const combo = s.combo + 1;
  const mult = Math.min(8, combo);
  const pts = 60 * mult;
  const coins = 8 + mult * 3;
  const score = s.score + pts;
  const baseSave: SaveState = { ...s.save, bestScore: Math.max(s.save.bestScore, score), coins: s.save.coins + coins };
  const [save, charge] = applyCharge(baseSave, s.charge + 1, fx);
  const tray = s.tray.filter((_, i) => !slots.includes(i));
  const next: GameState = {
    ...s,
    save,
    tray,
    score,
    combo,
    comboLeft: COMBO_WINDOW,
    charge,
    cleared: s.cleared + 1,
    idleSec: 0,
  };
  fx.push({ kind: 'pop', item: kind, slots, combo, pts, coins });
  if (allItems(s.cubbies).length === 0 && tray.length === 0) {
    return s.wave < 3 ? nextWave(next, fx) : finishStage(next, s.save.bestScore, fx);
  }
  return stay(next, fx);
}

function finalizePick(next: GameState, fx: FxEvent[]): StepResult {
  const triple = findTriple(next.tray);
  if (triple) return resolveAfterMatch(next, triple[0], triple[1], fx);
  if (next.tray.length >= TRAY_MAX) {
    fx.push({ kind: 'fail' });
    return stay({ ...next, modal: { kind: 'revive' } }, fx);
  }
  if (next.tray.length === TRAY_MAX - 1) fx.push({ kind: 'warn' });
  return stay(next, fx);
}

function pickTarget(s: GameState, cubbyId: number, slot: 0 | 1 | 2): readonly [Cubby, Row3, SlotItem] | null {
  if (!isActivePlay(s) || s.tray.length >= TRAY_MAX) return null;
  const cubby = s.cubbies[cubbyId];
  const front = cubby?.layers[0];
  const item = front?.[slot];
  return cubby && front && item ? [cubby, front, item] : null;
}

function handlePick(s: GameState, cubbyId: number, slot: 0 | 1 | 2): StepResult {
  const hit = pickTarget(s, cubbyId, slot);
  if (!hit) return stay(s);
  const [cubby, front, item] = hit;
  const [updated, revealed] = advanceCubby({
    ...cubby,
    layers: [setSlot(front, slot, null), ...cubby.layers.slice(1)],
  });
  const cubbies = s.cubbies.map((c) => (c.id === cubbyId ? updated : c));
  const [tray, toSlot] = insertGrouped(s.tray, { uid: item.uid, kind: item.kind, fromCubby: cubbyId, fromSlot: slot });
  const pair = tray.filter((t) => t.kind === item.kind).length === 2;
  const fx: FxEvent[] = [{ kind: 'fly', item: item.kind, fromCubby: cubbyId, fromSlot: slot, toSlot, pair }];
  let score = s.score;
  let save = s.save;
  if (revealed) fx.push({ kind: 'reveal', cubbyId });
  else if (isCubbyEmpty(updated)) {
    score += 50;
    save = { ...save, bestScore: Math.max(save.bestScore, score), coins: save.coins + 5 };
    fx.push({ kind: 'cubbyClear', cubbyId });
  }
  return finalizePick({ ...s, save, cubbies, tray, score, idleSec: 0 }, fx);
}

function handleBooster(s: GameState, id: BoosterId, free: boolean): StepResult {
  if (!isActivePlay(s) || (!free && s.save.charges[id] <= 0)) return stay(s);
  const res = runBooster({ ...s, idleSec: 0 }, id, resolveAfterMatch);
  if (!res) return stay(s);
  if (free) return res;
  const charges = { ...res.state.save.charges, [id]: Math.max(0, res.state.save.charges[id] - 1) };
  return { ...res, state: { ...res.state, save: { ...res.state.save, charges } } };
}

function handleRevive(s: GameState): StepResult {
  if (s.modal.kind !== 'revive') return stay(s);
  const rescued = s.tray.slice(-3);
  const tray = s.tray.slice(0, Math.max(0, s.tray.length - 3));
  let cubbies: readonly Cubby[] = s.cubbies;
  for (const t of rescued) cubbies = returnItemToCubbies(cubbies, t);
  return stay({ ...s, cubbies, tray, revived: true, idleSec: 0, modal: { kind: 'none' } }, [{ kind: 'undo' }]);
}

function handleTick(s: GameState, dt: number): StepResult {
  const adCooldown = Math.max(0, s.adCooldown - dt);
  if (!isActivePlay(s)) return stay({ ...s, adCooldown });
  const comboLeft = Math.max(0, s.comboLeft - dt);
  const combo = comboLeft > 0 ? s.combo : 0;
  return stay({ ...s, adCooldown, combo, comboLeft, idleSec: Math.min(10, s.idleSec + dt) });
}

function handleDouble(s: GameState): StepResult {
  if (s.modal.kind !== 'win' || s.modal.doubled) return stay(s);
  const save = { ...s.save, coins: s.save.coins + s.modal.coins };
  return stay({ ...s, save, modal: { ...s.modal, coins: s.modal.coins * 2, doubled: true } }, [{ kind: 'win' }]);
}

function handleNextLevel(s: GameState): StepResult {
  const wantAd = s.spec.level >= 2 && s.adCooldown <= 0;
  const next = loadBoard(s.save, s.spec.level + 1, 1, false);
  return wantAd
    ? { state: { ...next, score: s.score, adCooldown: AD_COOLDOWN }, fx: [], ad: 'midgame' }
    : stay({ ...next, score: s.score });
}

const HANDLERS: Readonly<Record<Action['type'], (s: GameState, a: Action) => StepResult>> = {
  tick: (s, a) => (a.type === 'tick' ? handleTick(s, a.dt) : stay(s)),
  start: (s) => stay({ ...s, modal: { kind: 'none' }, idleSec: 0 }),
  pick: (s, a) => (a.type === 'pick' ? handlePick(s, a.cubbyId, a.slot) : stay(s)),
  booster: (s, a) => (a.type === 'booster' ? handleBooster(s, a.id, a.free === true) : stay(s)),
  revive: (s) => handleRevive(s),
  doubleCoins: (s) => handleDouble(s),
  nextLevel: (s) => handleNextLevel(s),
  restart: (s) => stay(loadBoard(s.save, s.spec.level, 1, false)),
  pause: (s, a) => (a.type === 'pause' ? stay({ ...s, modal: a.on ? { kind: 'pause' } : { kind: 'none' } }) : stay(s)),
  mute: (s) => stay({ ...s, save: { ...s.save, muted: !s.save.muted } }),
  ad: (s, a) => (a.type === 'ad' ? stay({ ...s, adPlaying: a.playing }) : stay(s)),
};

export const step = (s: GameState, a: Action): StepResult => HANDLERS[a.type](s, a);
