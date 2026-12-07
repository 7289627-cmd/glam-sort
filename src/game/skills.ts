import type { SkillDef, SkillId } from '../content/types';

export const SKILLS: SkillDef[] = [
  {
    id: 'loupe',
    name: 'Nosy Lens',
    subtitle: 'Optical Forensic Magnifier',
    kind: 'hold',
    hotkey: 'Space',
    unlockCaseIndex: 1,
    freeTier1: true,
    icon: '🔍',
    quips: ['Enhance. ENHANCE. Too enhanced.', 'Ooh, tiny evidence. My favourite size.'],
    tiers: [
      { cost: 0, params: { zoom: 2.0, radius: 78, glint: 0, focusPull: 0 }, desc: '2.0× optical zoom lens; reveals tiny loupe clues.' },
      { cost: 300, params: { zoom: 2.5, radius: 96, glint: 1, focusPull: 0 }, desc: '2.5× zoom, larger glass, and mustard Detail Glint near clues.' },
      { cost: 800, params: { zoom: 3.0, radius: 114, glint: 1, focusPull: 1 }, desc: '3.0× zoom + Focus Pull highlights hidden clues inside glass.' },
    ],
  },
  {
    id: 'uv',
    name: 'Disco Truth Lamp',
    subtitle: 'Fluorescent UV Blacklight',
    kind: 'toggle',
    hotkey: 'U',
    unlockCaseIndex: 1,
    freeTier1: true,
    icon: '🔦',
    quips: ['Lights off. Secrets on.', 'Glowing AND guilty. Bold choice.'],
    tiers: [
      { cost: 0, params: { radiusFrac: 0.19, afterglow: 0 }, desc: 'Sweeps a UV cone revealing glowing invisible evidence.' },
      { cost: 350, params: { radiusFrac: 0.25, afterglow: 0 }, desc: '30% wider UV beam and brighter fluorescent trail glow.' },
      { cost: 850, params: { radiusFrac: 0.31, afterglow: 1 }, desc: 'Giant UV cone + Afterglow keeps spotted UV clues marked.' },
    ],
  },
  {
    id: 'biscuit',
    name: 'Biscuit, Fetch!',
    subtitle: 'K-9 Clue Sniffer Ping',
    kind: 'active',
    hotkey: 'B',
    unlockCaseIndex: 1,
    freeTier1: true,
    icon: '🐶',
    quips: ['He smells guilt. And ham. Mostly ham.', 'Good boy. Dramatic boy.'],
    tiers: [
      { cost: 0, charges: 2, cooldownS: 16, durationS: 4.5, params: { regionPx: 340, sonar: 0 }, desc: 'Biscuit sprints to an unfound clue and faints pointing at it.' },
      { cost: 400, charges: 2, cooldownS: 14, durationS: 5.5, params: { regionPx: 270, sonar: 1 }, desc: 'Tighter search ring + pulsing warm/cold sonar ripples.' },
      { cost: 900, charges: 3, cooldownS: 12, durationS: 6.5, params: { regionPx: 190, sonar: 1 }, desc: '3 charges + pinpoint 190px glow spotlight on nearest clue.' },
    ],
  },
  {
    id: 'freeze',
    name: 'Say Cheese, Sleaze!',
    subtitle: 'Vintage Sepia Freeze Flash',
    kind: 'active',
    hotkey: 'F',
    unlockCaseIndex: 3,
    freeTier1: true,
    icon: '📸',
    quips: ['Nobody blink. Somebody blinked.', 'This one is going on the fridge.'],
    tiers: [
      { cost: 0, charges: 1, cooldownS: 26, durationS: 7, params: { timeDividend: 0 }, desc: 'Freezes timer & crowd motion for 7s while clues stay vivid.' },
      { cost: 450, charges: 2, cooldownS: 22, durationS: 10, params: { timeDividend: 0 }, desc: '2 charges and 10s polaroid freeze window.' },
      { cost: 1000, charges: 2, cooldownS: 18, durationS: 14, params: { timeDividend: 2 }, desc: '14s freeze + Time Dividend (+2s bonus per clue found frozen).' },
    ],
  },
  {
    id: 'herring',
    name: 'Herring Aid',
    subtitle: 'Red-Herring Decoy Radar',
    kind: 'active',
    hotkey: 'R',
    unlockCaseIndex: 4,
    freeTier1: true,
    icon: '🐟',
    quips: ['Something is fishy. Specifically, that.', 'Three liars. None of them people.'],
    tiers: [
      { cost: 0, charges: 1, cooldownS: 20, durationS: 8, params: { debunkDp: 0 }, desc: 'Tags all 3 red herrings with flapping fish stickers.' },
      { cost: 400, charges: 2, cooldownS: 16, durationS: 14, params: { debunkDp: 0 }, desc: '2 charges and longer decoy exposure.' },
      { cost: 900, charges: 2, cooldownS: 14, durationS: 20, params: { debunkDp: 5 }, desc: 'Debunk: tapping tagged decoys awards +5 DP & +2s instead of penalty!' },
    ],
  },
  {
    id: 'curl',
    name: 'Curl Sense',
    subtitle: 'Combo & Hot/Cold Hair Curl',
    kind: 'passive',
    hotkey: '',
    unlockCaseIndex: 2,
    freeTier1: false,
    icon: '❓',
    quips: ['My hair is never wrong. My hair has a law degree.'],
    tiers: [
      { cost: 250, params: { comboWindowS: 8, maxMult: 2.0, coolHead: 0 }, desc: 'Extends combo window 6s → 8s and Pip’s curl twitches near clues.' },
      { cost: 600, params: { comboWindowS: 9, maxMult: 2.5, coolHead: 0 }, desc: 'Raises combo cap to ×2.5 + Hot Streak clue glint at 4×.' },
      { cost: 1100, params: { comboWindowS: 10, maxMult: 2.8, coolHead: 1 }, desc: 'Cool Head: your first misclick each case never breaks your combo.' },
    ],
  },
  {
    id: 'steady',
    name: 'Steady Hands',
    subtitle: 'Precision Tap & Anti-Dizzy',
    kind: 'passive',
    hotkey: '',
    unlockCaseIndex: 1,
    freeTier1: false,
    icon: '🧤',
    quips: ['Calculated tap. Totally meant to inspect that lamp.'],
    tiers: [
      { cost: 150, params: { snapMul: 1.25, forgive: 0, dizzyExtra: 0 }, desc: 'Increases forgiving clue tap-snap radius by +25%.' },
      { cost: 350, params: { snapMul: 1.3, forgive: 1, dizzyExtra: 0 }, desc: 'First misclick per case is completely forgiven.' },
      { cost: 800, params: { snapMul: 1.35, forgive: 1, dizzyExtra: 2 }, desc: 'Halves misclick time penalty and raises Dizzy threshold 3 → 5.' },
    ],
  },
  {
    id: 'hunch',
    name: 'Detective Hunch',
    subtitle: 'Case Board Deduction Assist',
    kind: 'board',
    hotkey: 'H',
    unlockCaseIndex: 2,
    freeTier1: false,
    icon: '💡',
    quips: ['Wait a second… check the red string!'],
    tiers: [
      { cost: 300, charges: 1, params: { uses: 1, highlightClincher: 0 }, desc: 'Crosses off 1 wrong suspect/deduction choice on the Case Board.' },
      { cost: 600, charges: 1, params: { uses: 1, highlightClincher: 1 }, desc: 'Also illuminates the clincher clue string on the board.' },
      { cost: 1000, charges: 2, params: { uses: 2, highlightClincher: 1 }, desc: '2 uses per case across Who, How, and Why deductions.' },
    ],
  },
];

export const SKILL_MAP: Record<SkillId, SkillDef> = Object.fromEntries(
  SKILLS.map((s) => [s.id, s])
) as Record<SkillId, SkillDef>;

export function ownedSkillCost(skills: Record<SkillId, number>): number {
  let sum = 0;
  for (const s of SKILLS) {
    const tier = skills[s.id] ?? 0;
    for (let i = 0; i < tier; i++) {
      sum += s.tiers[i].cost;
    }
  }
  return sum;
}
