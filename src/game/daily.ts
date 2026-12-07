import type { CaseDef, ChaosModifierId, DailyChallengeState } from '../content/types';
import { fnv1a32, mulberry32, seededShuffle } from '../engine/rng';

export const CHAOS_MODIFIERS: Record<ChaosModifierId, { name: string; desc: string }> = {
  lights_out: {
    name: 'Lights Out!',
    desc: 'Power failure! Only a moving spotlight illuminates the diorama.',
  },
  mirror_mix: {
    name: 'Mirror Mix',
    desc: 'The entire crime scene is flipped horizontally! Trust nothing.',
  },
  butterfingers: {
    name: 'Butterfingers Cat',
    desc: 'A mischievous cat bats every 3rd clue slightly off its perch!',
  },
  disco_fever: {
    name: 'Disco Fever',
    desc: 'Sweeping neon party lights bathe the diorama in groovy color shifts.',
  },
  earthquake: {
    name: 'Tiny Tremors',
    desc: 'Periodic gentle diorama tremors shake the miniature furniture!',
  },
  pigeon_patrol: {
    name: 'Pigeon Patrol',
    desc: 'Gus photobombs the scene — spot him for +50 bonus DP!',
  },
};

const MOD_LIST: ChaosModifierId[] = [
  'lights_out',
  'mirror_mix',
  'butterfingers',
  'disco_fever',
  'earthquake',
  'pigeon_patrol',
];

export function getUtcDateString(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function generateDailyChallenge(cases: CaseDef[], utcDate = getUtcDateString()): DailyChallengeState {
  const seed = fnv1a32(`busted-daily-v1:${utcDate}`);
  const rng = mulberry32(seed);

  // Pick case deterministically
  const caseIdx = Math.floor(rng() * cases.length);
  const chosen = cases[caseIdx];

  // Pick modifier mathematically guaranteed never to repeat on consecutive UTC days (even days 0..2, odd days 3..5)
  const dayNum = Math.floor(Date.parse(`${utcDate}T00:00:00Z`) / 86_400_000);
  const half = dayNum % 2 === 0 ? 0 : 3;
  const modifier = MOD_LIST[half + Math.floor(rng() * 3)];

  // Deterministically permute clue coordinates among existing safe clue anchor positions
  const eyeClues = chosen.clues.filter((c) => c.tool === 'eye');
  const coords = eyeClues.map((c) => ({ x: c.placement.x, y: c.placement.y }));
  const shuffled = seededShuffle(coords, rng);
  const slotOverrides: Record<string, { x: number; y: number }> = {};
  for (let i = 0; i < eyeClues.length; i++) {
    slotOverrides[eyeClues[i].id] = shuffled[i];
  }

  return {
    utcDate,
    caseId: chosen.id,
    modifier,
    modifierName: CHAOS_MODIFIERS[modifier].name,
    modifierDesc: CHAOS_MODIFIERS[modifier].desc,
    seed,
    slotOverrides,
  };
}
