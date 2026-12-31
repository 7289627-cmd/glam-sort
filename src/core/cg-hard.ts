import type { CgMode } from './cg-types';

/*
 * The stages that are hard on purpose, and say so. Their boards are not dealt by chance: these were picked out of
 * about 4,000 for each stage. Two careful ways of playing without help both lose most of them, one that digs and one
 * that builds on what the tray holds. Someone who plans every set wins nearly always, and so does a power-up used in
 * time. The Continue alone saves some. Like every board they can be cleared.
 */
const DEALS: Readonly<Partial<Record<number, readonly number[]>>> = {
  10: [7418905, 4018222, 19347724, 19344592, 2734430, 8127401],
  14: [5383864, 9316228, 6106405, 18896517, 4654266, 14618277],
  18: [6020344, 15472905, 15598956, 17224736, 17217446, 12799902],
  21: [9140025, 14839440, 3836111, 12096283, 19562028, 14778566],
  24: [333930, 3422848, 2926654, 9717360, 16256001, 4556119],
  27: [6735180, 759431, 2408853, 17237505, 18384445, 13971148],
  30: [17848690, 19760123, 9586720, 3193527, 3423840, 9999742],
  33: [15844419, 6695430, 16813721, 2866073, 18596431, 13756623],
  36: [19947514, 14708773, 2883695, 11690655, 3456260, 8893452],
};
const SUPER: readonly number[] = [18, 24, 30, 36];

export type Hard = 'HARD' | 'SUPER HARD';
export function hardness(stage: number, mode: CgMode): Hard | null {
  if (mode === 'daily' || !DEALS[stage]) return null;
  return SUPER.includes(stage) ? 'SUPER HARD' : 'HARD';
}

/** The hard deal for this try. After two that were lost comes an ordinary one, so nobody is stuck for long. */
export function hardDeal(stage: number, seed: number, lostBefore: number): number | null {
  const deals = DEALS[stage];
  if (!deals || lostBefore % 3 === 2) return null;
  return deals[seed % deals.length] ?? null;
}
