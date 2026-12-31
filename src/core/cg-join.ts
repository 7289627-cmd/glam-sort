import { BOUTIQUE_STATIONS, cgThemeUnlocked } from './cg-boutique';
import type { BoutiqueLevels } from './cg-boutique';
import { loadCgBoard } from './cg-stage';
import type { CgSave, CgState } from './cg-types';
import type { BoosterId, Charges } from './types';

/*
 * How two saves become one.
 * `portal` is the CrazyGames save, `now` is the copy on this device, and `base` is the last copy both had.
 * 1. What this device won since `base` is added to `portal`.
 * 2. `base` counts only if it has the same tag as `now`. If it is gone, nothing is added: of two saves with one
 *    tag the one with more stars earned leads. A save without a tag never met a portal, so all of it is new,
 *    unless the portal has the very same save.
 * 3. Stages, stage stars and best score: the higher one wins, so they never go backwards.
 * 4. Another tag is another account. Only what is new since `base` comes over from it. Two tags made within a day
 *    of each other are one account: it was still empty, and two open pages each gave it one.
 * 5. Upgrades the leading save lacks are bought from the joined stars, cheapest first. One that both bought is
 *    paid once. If both spent the same stars, what they no longer cover is not bought and costs nothing.
 * 6. Every upgrade owned gives its one booster. Only gifts and used boosters are counted on top of that.
 * 7. Sound and palette follow this device only if the player changed them here.
 * 8. Wins in a row and tries lost come from the save that is further on. A booster for a third win that was
 *    really played on both is kept from both, like the stars.
 * Two open tabs use the same rules: `portal` is then what the other tab stored on this device.
 */
export type SavePair = Readonly<{ base: CgSave; now: CgSave; portal: CgSave }>;
type Pick2 = (now: number, base: number, portal: number) => number;

/** A tag ends with the minute it was made. Tags without one are only equal to themselves. */
const madeAt = (tag: string): number => parseInt(tag.split('-')[1] ?? '', 36);
export const oneAccount = (a: string, b: string): boolean => a === b || Math.abs(madeAt(a) - madeAt(b)) < 24 * 60;

type Shop = Readonly<{ stars: number; boutique: BoutiqueLevels }>;

/** Tiers in one station get dearer as they go up, so the cheapest one first also buys them in order. */
function joinShop({ base, now, portal }: SavePair, best: Pick2, lead: Shop): Shop {
  const missing = BOUTIQUE_STATIONS.flatMap(({ id, costs }) => {
    const wanted = best(now.boutique[id], base.boutique[id], portal.boutique[id]);
    return costs
      .map((cost, i) => ({ id, cost, level: i + 1 }))
      .filter(({ level }) => level > lead.boutique[id] && level <= wanted);
  });
  return missing
    .sort((a, b) => a.cost - b.cost)
    .reduce<Shop>(
      (shop, { id, cost, level }) =>
        shop.stars < cost ? shop : { stars: shop.stars - cost, boutique: { ...shop.boutique, [id]: level } },
      { stars: lead.stars, boutique: lead.boutique },
    );
}

function joinStageStars({ base, now, portal }: SavePair, best: Pick2): CgSave['stageStars'] {
  const out: Record<string, number> = { ...portal.stageStars };
  for (const [stage, stars] of Object.entries(now.stageStars)) {
    const won = best(stars, base.stageStars[stage] ?? 0, portal.stageStars[stage] ?? 0);
    if (won > 0) out[stage] = won;
  }
  return out;
}

const given = (levels: BoutiqueLevels, id: BoosterId): number =>
  BOUTIQUE_STATIONS.flatMap((st) => st.rewards.slice(0, levels[st.id])).filter((reward) => reward === id).length;

function joinBonus({ base, now, portal }: SavePair, ahead: boolean, boutique: BoutiqueLevels): Charges {
  const sum = (id: BoosterId): number => {
    const extra = (s: CgSave): number => s.bonus[id] - given(s.boutique, id);
    const extras = ahead ? extra(now) : extra(portal) + extra(now) - extra(base);
    return Math.max(0, given(boutique, id) + extras);
  };
  return { undo: sum('undo'), magnet: sum('magnet'), shuffle: sum('shuffle') };
}

/** If only one save has a new daily, its count is right. Otherwise the later day wins, and its days are added to the
 * earlier streak when they reach it. One missed day between them is forgiven, like in the game. */
type Daily = Pick<CgSave, 'dailyDoneDay' | 'dailyStreak' | 'dailyBest'>;
function joinDaily({ base, now: a, portal: b }: SavePair): Daily {
  const [late, early] = a.dailyDoneDay >= b.dailyDoneDay ? [a, b] : [b, a];
  const dailyBest = Math.max(a.dailyBest, b.dailyBest);
  if (early.dailyDoneDay === base.dailyDoneDay && late.dailyStreak > early.dailyStreak) return { ...late, dailyBest };
  const gap = (Date.parse(late.dailyDoneDay) - Date.parse(early.dailyDoneDay)) / 86400000;
  const added = early.dailyStreak + Math.min(gap, late.dailyStreak);
  const streak = gap <= Math.max(2, late.dailyStreak) ? Math.max(late.dailyStreak, added) : late.dailyStreak;
  return {
    dailyDoneDay: late.dailyDoneDay,
    dailyStreak: streak,
    dailyBest: Math.max(streak, dailyBest),
  };
}

/** If both were played, the one that is further on decides. */
function joinRow({ base, now, portal }: SavePair): Pick<CgSave, 'winStreak' | 'losses'> {
  const sum = (s: CgSave): string => [s.unlockedStage, s.winStreak, s.losses].join();
  const played = (s: CgSave): boolean => sum(s) !== sum(base);
  const further = (now.unlockedStage - portal.unlockedStage) * 1000 + now.winStreak - portal.winStreak;
  const mine = played(now) && (!played(portal) || further >= 0);
  const { winStreak, losses } = mine ? now : portal;
  return { winStreak, losses };
}

type Settings = Pick<CgSave, 'theme' | 'musicOff' | 'effectsOff' | 'muted'>;
function joinSettings({ base, now, portal }: SavePair, boutique: BoutiqueLevels): Settings {
  const theme = now.theme === base.theme ? portal.theme : now.theme;
  return {
    theme: cgThemeUnlocked(boutique, theme) ? theme : 'velvet',
    musicOff: now.musicOff === base.musicOff ? portal.musicOff : now.musicOff,
    effectsOff: now.effectsOff === base.effectsOff ? portal.effectsOff : now.effectsOff,
    muted: now.muted === base.muted ? portal.muted : now.muted,
  };
}

const equal = (a: CgSave, b: CgSave): boolean =>
  JSON.stringify({ ...a, tag: '' }) === JSON.stringify({ ...b, tag: '' });
const known = ({ base, now, portal }: SavePair): boolean =>
  base.tag === now.tag && (now.tag !== '' || portal.tag === '' || !equal(now, portal));

export function joinSaves({ base: last, now, portal }: SavePair): CgSave {
  const base = known({ base: last, now, portal }) ? last : now;
  const pair: SavePair = { base, now, portal };
  const same = oneAccount(portal.tag, now.tag);
  const best: Pick2 = (n, b, p) => (same || n > b ? Math.max(n, p) : p);
  const earned = Math.max(0, now.totalStarsEarned - base.totalStarsEarned);
  const total = portal.totalStarsEarned + earned;
  const ahead = same && now.totalStarsEarned > total;
  const lead = ahead ? now : { ...portal, stars: portal.stars + earned };
  const { stars, boutique } = joinShop(pair, best, lead);
  const daily = same || now.dailyDoneDay !== base.dailyDoneDay ? joinDaily(pair) : portal;
  return {
    v: 9,
    tag: portal.tag,
    bonus: joinBonus(pair, ahead, boutique),
    bestScore: best(now.bestScore, base.bestScore, portal.bestScore),
    unlockedStage: best(now.unlockedStage, base.unlockedStage, portal.unlockedStage),
    stageStars: joinStageStars(pair, best),
    stars,
    totalStarsEarned: Math.max(total, lead.totalStarsEarned),
    boutique,
    dailyDoneDay: daily.dailyDoneDay,
    dailyStreak: daily.dailyStreak,
    dailyBest: daily.dailyBest,
    ...joinRow(pair),
    ...joinSettings(pair, boutique),
    runs: Math.max(now.runs, portal.runs),
  };
}

/** No move was made, on this board or on one that waits behind it. */
export const unstarted = (s: CgState): boolean =>
  s.parked === null && s.tray.length + s.cleared + s.score + s.tierIndex === 0;

const untouched = (s: CgState): boolean =>
  s.mode === 'journey' &&
  s.tab === 'play' &&
  s.modal.kind === 'none' &&
  s.score + s.tierIndex === 0 &&
  s.tiles.length === s.totalTriples * 3 &&
  s.spec.wave === s.save.unlockedStage;

/** A saved game that arrives during play. A board in progress stays; an opening board nobody touched moves on.
 * A board that was played under another account goes. */
export function adoptSave(s: CgState, save: CgSave): CgState {
  if (s.save.tag !== '' && !oneAccount(s.save.tag, save.tag))
    return loadCgBoard(save, { stage: save.unlockedStage, mode: 'journey', dayKey: s.today, seed: s.seed });
  if (untouched(s) && save.unlockedStage > s.spec.wave) {
    const board = loadCgBoard(save, { stage: save.unlockedStage, mode: 'journey', dayKey: s.today, seed: s.seed });
    return { ...board, adCooldown: s.adCooldown, parked: s.parked };
  }
  const charge = (id: BoosterId): number => Math.max(0, s.charges[id] + save.bonus[id] - s.save.bonus[id]);
  return {
    ...s,
    save,
    charges: { undo: charge('undo'), magnet: charge('magnet'), shuffle: charge('shuffle') },
    runBestStart: save.bestScore > s.score ? save.bestScore : s.runBestStart,
  };
}
