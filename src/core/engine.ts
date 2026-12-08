import { findTriple, insertGrouped, returnItemToCubbies, runBooster, setSlot } from './boosters';
import { allItems, buildBoard, levelSpec, pickVip } from './levels';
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
const COMBO_WINDOW = 5.5;
const AD_COOLDOWN = 150;

const stay = (state: GameState, fx: readonly FxEvent[] = []): StepResult => ({ state, fx });

function loadLevel(save: SaveState, level: number, showTitle: boolean): GameState {
  const spec = levelSpec(level);
  const seed = (level * 2654435761) >>> 0;
  const [cubbies, s1, nextUid] = buildBoard(spec, seed);
  const [vip, s2] = spec.vip ? pickVip(cubbies, s1) : [null, s1];
  return {
    save,
    spec,
    cubbies,
    tray: [],
    vip,
    timeLeft: spec.seconds,
    freezeLeft: 0,
    combo: 0,
    comboLeft: 0,
    score: 0,
    cleared: 0,
    totalTriples: spec.triples,
    revived: false,
    modal: showTitle ? { kind: 'title' } : { kind: 'none' },
    adPlaying: false,
    adCooldown: AD_COOLDOWN,
    seed: s2,
    nextUid,
  };
}

export const initGame = (save: SaveState): GameState => loadLevel(save, save.level, true);
export const isActivePlay = (s: GameState): boolean => s.modal.kind === 'none' && !s.adPlaying;

function advanceCubby(c: Cubby): readonly [Cubby, boolean] {
  const front = c.layers[0];
  if (!front || front.some((x) => x !== null)) return [c, false];
  return [{ ...c, layers: c.layers.slice(1) }, c.layers.length > 1];
}

function calcStars(s: GameState): Stars {
  const ratio = s.timeLeft / Math.max(1, s.spec.seconds);
  if (ratio >= 0.45 && !s.revived) return 3;
  return ratio >= 0.2 ? 2 : 1;
}

function unlockLocks(cubbies: readonly Cubby[]): readonly [readonly Cubby[], readonly FxEvent[]] {
  const fx: FxEvent[] = [];
  const next = cubbies.map((c) => {
    if (c.lock <= 0) return c;
    const nl = c.lock - 1;
    if (nl === 0) fx.push({ kind: 'unlock', cubbyId: c.id });
    return { ...c, lock: nl };
  });
  return [next, fx];
}

function resolveAfterMatch(s: GameState, kind: ItemKind, slots: readonly number[], fx: FxEvent[]): StepResult {
  const tray = s.tray.filter((_, i) => !slots.includes(i));
  const [cubbies, unlockFx] = unlockLocks(s.cubbies);
  const combo = Math.min(5, s.combo + 1);
  const hitVip = s.vip === kind;
  const coins = (hitVip ? 15 : 5) + combo * 2;
  fx.push({ kind: 'pop', item: kind, slots, combo, vip: hitVip, coins }, ...unlockFx);
  const [vip, seed] = hitVip ? pickVip(cubbies, s.seed) : [s.vip, s.seed];
  const won = allItems(cubbies).length + tray.length === 0;
  const winCoins = won ? 30 + calcStars(s) * 15 : 0;
  const save: SaveState = {
    ...s.save,
    coins: s.save.coins + coins + winCoins,
    level: won ? Math.max(s.save.level, s.spec.level + 1) : s.save.level,
    streak: won ? s.save.streak + 1 : s.save.streak,
  };
  if (won) fx.push({ kind: 'win' });
  const modal = won ? ({ kind: 'win', stars: calcStars(s), coins: winCoins, doubled: false } as const) : s.modal;
  return stay(
    {
      ...s,
      save,
      cubbies,
      tray,
      vip,
      seed,
      combo,
      comboLeft: COMBO_WINDOW,
      score: s.score + 50 * combo,
      cleared: s.cleared + 1,
      modal,
    },
    fx,
  );
}

function finalizePick(next: GameState, fx: FxEvent[]): StepResult {
  const triple = findTriple(next.tray);
  if (triple) return resolveAfterMatch(next, triple[0], triple[1], fx);
  if (next.tray.length >= TRAY_MAX) {
    fx.push({ kind: 'fail' });
    return stay({ ...next, modal: { kind: 'revive', reason: 'tray' } }, fx);
  }
  if (next.tray.length === TRAY_MAX - 1) fx.push({ kind: 'warn' });
  return stay(next, fx);
}

function pickTarget(s: GameState, cubbyId: number, slot: 0 | 1 | 2): readonly [Cubby, Row3, SlotItem] | null {
  if (!isActivePlay(s) || s.tray.length >= TRAY_MAX) return null;
  const cubby = s.cubbies[cubbyId];
  if (!cubby || cubby.lock > 0) return null;
  const front = cubby.layers[0];
  const item = front?.[slot];
  return front && item ? [cubby, front, item] : null;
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
  const fx: FxEvent[] = [{ kind: 'fly', item: item.kind, fromCubby: cubbyId, fromSlot: slot, toSlot }];
  if (revealed) fx.push({ kind: 'reveal', cubbyId });
  return finalizePick({ ...s, cubbies, tray }, fx);
}

function handleBooster(s: GameState, id: BoosterId, free: boolean): StepResult {
  if (!isActivePlay(s) || (!free && s.save.charges[id] <= 0)) return stay(s);
  const res = runBooster(s, id, resolveAfterMatch);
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
  return stay({ ...s, cubbies, tray, timeLeft: Math.max(s.timeLeft, 35), revived: true, modal: { kind: 'none' } }, [
    { kind: 'undo' },
  ]);
}

function handleTick(s: GameState, dt: number): StepResult {
  const adCooldown = Math.max(0, s.adCooldown - dt);
  if (!isActivePlay(s)) return stay({ ...s, adCooldown });
  const freezeLeft = Math.max(0, s.freezeLeft - dt);
  const timeLeft = freezeLeft > 0 ? s.timeLeft : Math.max(0, s.timeLeft - dt);
  const comboLeft = Math.max(0, s.comboLeft - dt);
  const combo = comboLeft > 0 ? s.combo : 0;
  if (timeLeft <= 0) {
    return stay(
      { ...s, adCooldown, freezeLeft, timeLeft: 0, combo: 0, comboLeft: 0, modal: { kind: 'revive', reason: 'time' } },
      [{ kind: 'fail' }],
    );
  }
  return stay({ ...s, adCooldown, freezeLeft, timeLeft, combo, comboLeft });
}

function handleDouble(s: GameState): StepResult {
  if (s.modal.kind !== 'win' || s.modal.doubled) return stay(s);
  const save = { ...s.save, coins: s.save.coins + s.modal.coins };
  return stay({ ...s, save, modal: { ...s.modal, coins: s.modal.coins * 2, doubled: true } }, [{ kind: 'win' }]);
}

function handleNextLevel(s: GameState): StepResult {
  const wantAd = s.spec.level >= 2 && s.adCooldown <= 0;
  const next = loadLevel(s.save, s.spec.level + 1, false);
  return wantAd ? { state: { ...next, adCooldown: AD_COOLDOWN }, fx: [], ad: 'midgame' } : stay(next);
}

const HANDLERS: Readonly<Record<Action['type'], (s: GameState, a: Action) => StepResult>> = {
  tick: (s, a) => (a.type === 'tick' ? handleTick(s, a.dt) : stay(s)),
  start: (s) => stay({ ...s, modal: { kind: 'none' } }),
  pick: (s, a) => (a.type === 'pick' ? handlePick(s, a.cubbyId, a.slot) : stay(s)),
  booster: (s, a) => (a.type === 'booster' ? handleBooster(s, a.id, a.free === true) : stay(s)),
  revive: (s) => handleRevive(s),
  doubleCoins: (s) => handleDouble(s),
  nextLevel: (s) => handleNextLevel(s),
  restart: (s) => stay(loadLevel(s.save, s.spec.level, false)),
  pause: (s, a) => (a.type === 'pause' ? stay({ ...s, modal: a.on ? { kind: 'pause' } : { kind: 'none' } }) : stay(s)),
  mute: (s) => stay({ ...s, save: { ...s.save, muted: !s.save.muted } }),
  ad: (s, a) => (a.type === 'ad' ? stay({ ...s, adPlaying: a.playing }) : stay(s)),
};

export const step = (s: GameState, a: Action): StepResult => HANDLERS[a.type](s, a);
