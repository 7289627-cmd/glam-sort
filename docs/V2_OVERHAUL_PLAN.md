# BUSTED! Midnight Mysteries — V2 Overhaul Plan

> Design sub-agent deliverable · 2026-12-07 · repo: `C:\Users\omar0\.t3\projects\item-finder-game` · no repo files edited.

**Blocker found first:** the git repo has **zero commits** (`master` is unborn; only `README.md` and `assets/icon.svg` are staged). v1 exists only in the working tree. Phase 0 step 1 snapshots it.

**Two root failures in v1**
- **One owner of everything.** A 2,302-line `GameApp` class owned DOM, input, rendering, rules, economy and QA hooks, mutating a 50-field `ActiveCaseSession` (9 booleans, 7 timers, 6 Sets). Contradictory states (`loupeActive && uvActive`, `collarMode` with the board open, stars without a solve) were representable and patched one by one.
- **The pipeline produced the sticker look on purpose.** `docs/CREATIVE_BIBLE.md` §3 rule 2: *"NO clues or characters baked into the base plate."* `scripts/art/process-all.mjs` flood-fills and chroma-keys outlined sprite sheets; the renderer composites them with fake contact shadows; the "2 px dark plum outline" rule outlined every clue.

**What V2 does instead:** state is a handful of discriminated unions driven by one pure reducer; clues are painted into the scene and *found there* by a vision-verified hotspot map.

| Metric | v1 | V2 |
|---|---|---|
| `src/` LOC | 8,217 | **~2,500** (3.3× cut), hard gate 2,600 |
| Largest file | 2,302 | 175 (`view/plateGl.ts`) |
| Classes / `any` / `as` / `!` | 4 / some / many / many | **0 / 0 / 0 / 0** (lint-enforced) |
| Scene images per case | 1 plate + ~30 sprites + 6 shared cast stickers | **6 painted images, 0 sprites** |
| Scene draws per frame | 40+ sprite draws | **1 full-screen triangle** |
| Config space | 8 overlays × 5 entity kinds × 4 difficulties × 8 skills × 3 tiers × 6 chaos mods | 3 screens × 6 plays, 4 skills, 2 remix mods |

---

## 1. Abstraction Autopsy Table

| # | v1 abstraction | v1 LOC | Verdict | V2 home | V2 LOC |
|---|---|---|---|---|---|
| 1 | `GameApp` God-class: chrome builder, case loader, gestures, 6 skill triggers, 5 entity tap handlers, dizzy/combo, 8 overlays, collar mode, DP scoring, HUD, loop, QA API | 2,302 | **KILL** (split) | `core/model.ts` 160 · `core/hunt.ts` 125 · `view/stage.ts` 60 · `view/input.ts` 75 · `view/hud.ts` 70 · `view/screens.ts` 125 · `view/fx.ts` 60 | 675 |
| 2 | `ActiveCaseSession` (50 mutable fields) | (in #1) | **KILL** | `Run` + `Play` + `HuntState` unions | (in #4) |
| 3 | `content/cases.ts`: 6 cases × (4 suspects w/ voice params + 2 reply trees, 10 sprite-placed clues w/ riddles, 3 herrings, 3 gags, Gus, how/why options) | 1,990 | **KILL & REWRITE** | `content/{manor,express,masquerade,lighthouse}.ts` (4 × 58) + `content/cases.ts` 15 | 247 |
| 4 | `content/types.ts`: `SpritePlacement`, `ClueDef` + `"CLEARS:a"` string DSL, `RedHerringDef`, `WildGagDef`, `SkillDef`/`TierDef`, `DifficultyConfig`, chaos mods, v1 `SaveState` | 250 | **MERGE → REWRITE** | `core/types.ts` (all unions) | 125 |
| 5 | `DioramaRenderer`: 12-pass sticker compositor, occluders, contact shadows, particles, 8 procedural UV-decal painters, loupe re-render, 8 FX modes, debug overlay, capture cursor | 733 | **KILL** | job moves into the shader (#6) + `fx.ts`; Canvas2D path shrinks to `view/plate2d.ts` | 45 |
| 6 | `WebGL2PlateRenderer` (`glPlate.ts`): depth parallax + 8 light pools + disco | 264 | **KEEP idea, REWRITE** | `view/plateGl.ts`: full-screen triangle; parallax, UV beam, blacklight, 2.5× loupe, flicker, dust in one shader | 175 |
| 7 | `DioramaCamera`: inertia, tweens, shake, idle sway, intro trapezoid, portrait mode | 247 | **SHRINK** | `view/camera.ts`: pure cover-fit / pan / zoomAt / toPlate / toScreen | 55 |
| 8 | `projection.ts`: 3200×1800 world, per-depth layer + sprite transforms | 101 | **MERGE** | `view/camera.ts` | (in #7) |
| 9 | `scene/hitTest.ts`: two-pass alpha mask + snap disk, z-sort, 5 entity kinds | 133 | **KILL** | `hitZone()` in `core/hunt.ts` (ellipse + parallax + loupe inverse, ~20 lines) | (in #1) |
| 10 | `AssetStore`: sprite loader + per-sprite alpha masks (memory bloat) | 98 | **KILL** | 8-line `loadImage()` in `view/stage.ts` | (in #1) |
| 11 | `EventBus<any>` | 21 | **KILL** | `Effect` union returned by `update()` | 0 |
| 12 | `engine/rng.ts` | 28 | **KEEP** | `core/daily.ts` (seed-in/seed-out pure mulberry32) | (in #15) |
| 13 | `game/skills.ts`: 8 skills × 3 tiers × loose param bags + costs | 147 | **KILL** | 4 dual-use skills, no tiers (types + hunt + lab) | 0 |
| 14 | `game/difficulties.ts`: 4 modes × 14 knobs + 7 ranks/clout | 85 | **KILL** | one tuned curve + Daily Remix | 0 |
| 15 | `game/daily.ts`: 6 chaos modifiers + slot overrides | 75 | **SHRINK** | `core/daily.ts` (2 remix modifiers) | 35 |
| 16 | `SaveManager`: legacy migration, merge, derived DP economy | 212 | **SHRINK** | `platform/save.ts`: guarded parse + store (CG Data module syncs itself; no merge) | 60 |
| 17 | `PlatformSDK` class | 299 | **KEEP behaviour, SHRINK** | `platform/sdk.ts`: module functions + `AdOutcome` union | 110 |
| 18 | `AudioEngine`: 5-stem adaptive music, gibberish voice synth, capture log | 359 | **SHRINK** | `platform/audio.ts`: SFX buffers + 2 music loops + ambience | 90 |
| 19 | `audio/manifest.generated.json` | 62 | **KILL** | typed `Sfx` union + path table | 0 |
| 20 | `main.ts` | 71 | **REWRITE** | boot, RAF loop, dispatch, effect runner, derived SDK/music/save sync, QA hook | 70 |
| 21 | `styles.css` | 728 | **SHRINK** | compact one-rule-per-line CSS | 190 |
| 22 | `vite-env.d.ts` | 12 | **KEEP/MERGE** | `env.d.ts` (env + `Window` augmentation) | 20 |
| N1 | — | — | **ADD** Evidence Crush | `core/grid.ts` 100 · `core/lab.ts` 55 · `view/board.ts` 70 | 225 |
| N2 | — | — | **ADD** Forensic micro-games | `core/mini.ts` 100 · `view/miniView.ts` 110 | 210 |
| N3 | — | — | **ADD** Cold open + DOM kit | `view/coldOpen.ts` 50 · `view/dom.ts` 35 | 85 |
| N4 | — | — | **ADD** Vision-verified zones | `content/zones.gen.ts` (generated) | 80 |
| | **Total** | **8,217** | | | **2,497** |

**Features deleted outright:** Wild Gags (18) · Red Herrings (18) · Gus pigeon meta-hunt + Case 6 hidden suspect · 48 interrogation replies · How/Why multiple choice · Collar mode · DP economy, skill shop, tiers, ranks, clout, trophies, badges · 4 difficulties · dizzy penalty · curl combo multiplier · adaptive stems · voice synth · idle camera sway · intro trapezoid · debug overlay · capture cursor.

**Assets & tooling deleted:** `public/cases/*/{item,actor}_*.webp`, `public/shared/*` · `art-src/raw/*_items.jpg|*_actors.jpg` · `scripts/art/process-all.mjs` (346, chroma/flood-fill extraction) · `scripts/art/verify-art.mjs` (61, alpha QA) · archive `scripts/audio/build-all.mjs` (961; rendered MP3s stay) · capture scripts rewritten in Phase 6.

---

## 2. V2 Type Architecture

### 2.1 `src/core/types.ts` (complete, ~125 LOC)

```ts
// src/core/types.ts — the whole game vocabulary. Types only; zero logic.

// ── Primitives ──────────────────────────────────────────────────────────────
export type Vec2 = Readonly<{ x: number; y: number }>;
/** Plate-normalised ellipse: x,y ∈ [0,1]; rx = fraction of plate WIDTH, ry = fraction of plate HEIGHT. */
export type Ellipse = readonly [x: number, y: number, rx: number, ry: number];
export type CaseId = 'manor' | 'express' | 'masquerade' | 'lighthouse';
export type SkillId = 'loupe' | 'uv' | 'hound' | 'flash';
export type Need = 'eye' | 'loupe' | 'uv';
export type Gem = 'key' | 'vial' | 'lens' | 'seal' | 'file' | 'badge';
export type SuspectIx = 0 | 1 | 2 | 3;
export type Stars = 1 | 2 | 3;
export type Charges = Readonly<Record<SkillId, number>>;

// ── Content: authored (content/*.ts) + generated (content/zones.gen.ts) ─────
type Geo = Readonly<{ id: string; label: string; hit: Ellipse; z: number }>; // z = depth ∈ [0,1] from depth.webp
export type ClueZone =
  | (Geo & Readonly<{ kind: 'item'; need: 'eye' | 'loupe' }>) // painted into plate.webp
  | (Geo & Readonly<{ kind: 'trace'; need: 'uv' }>) // fluorescent: exists ONLY in uv.webp
  | (Geo & Readonly<{ kind: 'exhibit'; need: Need; exhibit: 'A' | 'B' }>); // story evidence → examine beat

export type Reveal = Readonly<{ trait: string; line: string }>;
export type LabGoal =
  | Readonly<{ kind: 'collect'; gem: Gem; count: number }> // "Forensic Lab Report"
  | Readonly<{ kind: 'unlock'; locks: readonly number[] }>; // "Locked Case Box": locked cell indices
export type Examine =
  | Readonly<{ game: 'dust' }>
  | Readonly<{ game: 'tumbler' }>
  | Readonly<{ game: 'shred'; note: string }>; // note rendered in-canvas (no AI text in images)
export type Beat =
  | Readonly<{ kind: 'coldOpen' }>
  | Readonly<{ kind: 'hunt'; light: 'day' | 'blacklight'; pick: number; must: string }>
  | Readonly<{ kind: 'examine'; zone: string; test: Examine; reveals: Reveal }>
  | Readonly<{ kind: 'lab'; goal: LabGoal; moves: number; reveals: Reveal }>
  | Readonly<{ kind: 'accuse' }>;

export type Suspect = Readonly<{ name: string; role: string; alibi: string; has: readonly string[] }>;
export type Panel = Readonly<{ caption: string; focus: Vec2 }>;
export type Light = Readonly<{
  at: Vec2; r: number; rgb: readonly [number, number, number]; flicker: 'steady' | 'candle' | 'storm';
}>;
export type CaseSpec = Readonly<{
  id: CaseId;
  title: string;
  place: string;
  par: number; // seconds per hunt for the par star
  panels: readonly [Panel, Panel, Panel]; // open-1..3.webp; panel 2 = 4-portrait lineup (deduce board reuses it)
  suspects: readonly [Suspect, Suspect, Suspect, Suspect];
  culprit: SuspectIx; // structurally one of the four
  lights: readonly Light[];
  beats: readonly Beat[];
  reveal: string;
}>;

// ── Runtime: plain JSON (no Set/Map/class) so QA, saves and tests can snapshot it ──
export type LensState =
  | Readonly<{ kind: 'off' }>
  | Readonly<{ kind: 'loupe'; at: Vec2 }>
  | Readonly<{ kind: 'uv'; at: Vec2 }>;
export type Boost =
  | Readonly<{ kind: 'none' }>
  | Readonly<{ kind: 'hound'; target: string; left: number }>
  | Readonly<{ kind: 'flash'; left: number }>;
export type HuntState = Readonly<{
  light: 'day' | 'blacklight';
  targets: readonly string[];
  found: readonly string[];
  lens: LensState;
  boost: Boost;
  clock: number; // counts toward par; paused while Flash is active
  fumble: number; // tap lockout after 3 misses inside 2 s
  misses: readonly number[];
}>;

export type Power = 'none' | 'laserH' | 'laserV' | 'bomb';
export type Tile =
  | Readonly<{ id: number; kind: 'gem'; gem: Gem; power: Power }>
  | Readonly<{ id: number; kind: 'prism' }>; // a prism has no colour
export type Grid = readonly (Tile | null)[]; // 7×7 row-major; null only inside cascade frames
export type LabState = Readonly<{
  grid: Grid; locks: readonly number[]; movesLeft: number; got: number;
  seed: number; nextId: number; frames: readonly Grid[]; armed: SkillId | null;
}>;

export type MiniGameState =
  | Readonly<{ game: 'dust'; left: number; brushed: readonly number[] }> // 16×10 coverage cells
  | Readonly<{ game: 'tumbler'; left: number; ring: 0 | 1 | 2; deg: readonly [number, number, number] }>
  | Readonly<{ game: 'shred'; left: number; order: readonly number[]; held: number | null }>;

export type Play =
  | Readonly<{ kind: 'coldOpen'; panel: 0 | 1 | 2; t: number }>
  | Readonly<{ kind: 'hunt'; hunt: HuntState }>
  | Readonly<{ kind: 'examine'; mini: MiniGameState }>
  | Readonly<{ kind: 'lab'; lab: LabState }>
  | Readonly<{ kind: 'labFailed'; lab: LabState }> // non-gameplay: the only in-case screen with a rewarded offer
  | Readonly<{ kind: 'accuse'; focus: SuspectIx | null }>;
export type Run = Readonly<{
  caseId: CaseId; daily: string | null; seed: number; beat: number; play: Play;
  traits: readonly string[]; wrong: number; overPar: boolean; seconds: number;
}>;
export type Screen =
  | Readonly<{ kind: 'title' }>
  | Readonly<{ kind: 'run'; run: Run }>
  | Readonly<{ kind: 'result'; caseId: CaseId; stars: Stars; daily: boolean; rewardUsed: boolean }>;
export type Overlay = 'none' | 'pause' | 'ad';
export type AppState = Readonly<{ save: SaveState; screen: Screen; overlay: Overlay; adCooldown: number }>;

// ── Persistence (CrazyGames Data module → localStorage fallback) ─────────────
export type CaseRecord = Readonly<{ stars: Stars; best: number }>;
export type SaveState = Readonly<{
  v: 2;
  solved: Readonly<Partial<Record<CaseId, CaseRecord>>>; // absent = unsolved; no boolean to disagree with stars
  charges: Charges;
  daily: Readonly<{ day: string; streak: number }> | null;
  settings: Readonly<{ music: number; sfx: number; motion: 'full' | 'reduced' }>;
}>;

// ── Input → reducer (nested unions keep every switch ≤ 6 cases → complexity ≤ 8) ──
export type Tap = Readonly<{ at: Vec2; shift: Vec2; slop: number; lensR: number }>; // plate-UV; shift = tilt·amp
export type HuntAction =
  | Readonly<{ kind: 'tap'; tap: Tap }>
  | Readonly<{ kind: 'lens'; lens: LensState }>
  | Readonly<{ kind: 'skill'; skill: 'hound' | 'flash' }>;
export type LabAction =
  | Readonly<{ kind: 'swap'; a: number; b: number }>
  | Readonly<{ kind: 'arm'; skill: SkillId }>
  | Readonly<{ kind: 'aim'; cell: number }>
  | Readonly<{ kind: 'retry' }>;
export type MiniAction =
  | Readonly<{ kind: 'brush'; cells: readonly number[] }>
  | Readonly<{ kind: 'stop' }>
  | Readonly<{ kind: 'pick'; strip: number }>;
export type Reward = 'charges' | 'moves';
export type NavAction =
  | Readonly<{ kind: 'start'; caseId: CaseId; day: string | null }> // day ≠ null ⇒ Daily Remix
  | Readonly<{ kind: 'next'; all: boolean }> // cold-open panel / skip; result → next case
  | Readonly<{ kind: 'title' }>
  | Readonly<{ kind: 'pause'; on: boolean }>
  | Readonly<{ kind: 'ad'; playing: boolean }>
  | Readonly<{ kind: 'reward'; reward: Reward }>;
export type Action =
  | Readonly<{ type: 'tick'; dt: number }>
  | Readonly<{ type: 'hunt'; a: HuntAction }>
  | Readonly<{ type: 'lab'; a: LabAction }>
  | Readonly<{ type: 'mini'; a: MiniAction }>
  | Readonly<{ type: 'accuse'; who: SuspectIx; confirm: boolean }>
  | Readonly<{ type: 'nav'; a: NavAction }>;

// ── Reducer output: effects are data; main.ts executes them ─────────────────
export type Sfx =
  | 'tap' | 'find' | 'exhibit' | 'miss' | 'lens' | 'skill' | 'match'
  | 'special' | 'crack' | 'busted' | 'wrong' | 'page' | 'thunder';
export type AdRequest = Readonly<{ type: 'midgame' }> | Readonly<{ type: 'rewarded'; reward: Reward }>;
export type Effect =
  | Readonly<{ kind: 'sfx'; sfx: Sfx }>
  | Readonly<{ kind: 'found'; zone: string }> // view: gold ring + Polaroid crop + evidence tag for exhibits
  | Readonly<{ kind: 'ad'; ad: AdRequest }>
  | Readonly<{ kind: 'happy' }>; // sdk.happytime() on BUSTED
export type Step = Readonly<{ state: AppState; fx: readonly Effect[] }>;
```

### 2.2 Illegal states that can no longer be written

| v1 bug class | V2 guarantee |
|---|---|
| `loupeActive && uvActive` | `LensState` holds exactly one lens |
| Hound hint without a target; boosts stacking | `Boost` union: one active boost; `hound` requires `target` |
| Prism with a colour | `Tile` union |
| Culprit id not among suspects | `culprit: SuspectIx` indexes a 4-tuple |
| `solved: true` with `stars: 0` | `solved: Partial<Record<CaseId, CaseRecord>>` |
| Tumbler angles leaking into the shred game | `MiniGameState` union |
| Lab state while hunting; pause stacked on an ad | `Play` union; `Overlay` is a single value |
| Evidence fact on a filler item | only `ClueZone.exhibit` carries an exhibit letter |
| Rewarded button on a live screen | rendered only from `Screen.result` and `Play.labFailed` (both non-live); e2e asserts |

**Rules unit tests enforce (not types):** beat zone ids exist in the scene's zones; the trait logic narrows 4→3→2→1 to the culprit; zone extents don't overlap; all geometry in [0,1].

### 2.3 Reducer contracts (pure; `core/` may not touch DOM, time or randomness)

```ts
export function init(save: SaveState): AppState;
export function update(s: AppState, a: Action): Step;      // one 6-case switch; each case delegates
export const isLive = (s: AppState): boolean =>             // drives gameplayStart/Stop (derived, never forgotten)
  s.overlay === 'none' && s.screen.kind === 'run' && s.screen.run.play.kind !== 'labFailed';
export function hitZone(zones: readonly ClueZone[], open: readonly string[], tap: Tap,
  lens: LensState, dark: boolean): ClueZone | null;        // best normalised ellipse distance ≤ 1
export function swap(lab: LabState, a: number, b: number): LabState;  // fills lab.frames for the view
export function miniStep(m: MiniGameState, a: MiniAction): MiniGameState | 'cracked';
export const rand = (seed: number): readonly [value: number, seed: number] => { /* mulberry32, pure */ };
```

The shell **derives** instead of emitting effects: `gameplayStart/Stop` ← `isLive(prev) !== isLive(next)`; music mood ← `screen`/`play.kind`; save ← `next.save !== prev.save` (debounced 500 ms + flush on `pagehide`/hidden).

**Hit test — exact under depth parallax and the 2.5× loupe** (mirrors the shader):
```ts
const ASPECT = 16 / 9, FOCUS = 0.55, MAG = 2.5;
const reachable = (need: Need, lens: LensState['kind'], inLens: boolean, dark: boolean): boolean =>
  need === 'eye' ? !dark || inLens : need === lens && inLens;
function ellipseDist(z: ClueZone, p: Vec2, tap: Tap, mag: number): number {
  const [x, y, rx, ry] = z.hit;
  const s = tap.slop / mag; // 22-CSS-px touch slop (in plate-UV x) shrinks inside the loupe
  return Math.hypot(
    (p.x - (x + tap.shift.x * (z.z - FOCUS))) / (rx + s),
    (p.y - (y + tap.shift.y * (z.z - FOCUS))) / (ry + s * ASPECT),
  );
}
// inLens = lens.kind !== 'off' && hypot(tap.at.x − lens.at.x, (tap.at.y − lens.at.y) / ASPECT) ≤ tap.lensR
// probe  = lens.kind === 'loupe' && inLens ? lens.at + (tap.at − lens.at) / MAG : tap.at   (shader's exact inverse)
```

### 2.4 Lint-proof patterns (hand these to every agent)

```ts
// ① DOM without `as` or `!`
export function byId<T extends HTMLElement>(id: string, kind: new () => T): T {
  const el = document.getElementById(id);
  if (el instanceof kind) return el;
  throw new Error(`missing #${id}`);
}
// ② unknown JSON → typed state via guards (JSON.parse's `any` → `unknown` is allowed)
const isObj = (x: unknown): x is Readonly<Record<string, unknown>> => typeof x === 'object' && x !== null;
// ③ Exhaustive switch, NO default: a new union member breaks tsc AND lint
const pinText = (z: ClueZone): string | null => {
  switch (z.kind) {
    case 'item':
    case 'trace':
      return null;
    case 'exhibit':
      return `EXHIBIT ${z.exhibit} · ${z.label}`;
  }
};
// ④ Narrowing a nested union = type predicate, never an assertion
export const playIs = <K extends Play['kind']>(p: Play, k: K): p is Extract<Play, { kind: K }> => p.kind === k;
// ⑤ Big dispatch → lookup table: Readonly<Record<SkillId, (s: LabState, cell: number) => LabState>>
// ⑥ Platform singletons = module-level `let` + small functions. No classes, no factory closures > 45 lines
//    (max-lines-per-function counts every nested closure inside the factory).
```


---

## 3. AI-Agent Guardrails

### 3.1 `eslint.config.mjs`

`defineConfig` from `eslint/config` is the current documented wrapper. ESLint HEAD is v10, so pin `eslint@^9.22` per the directive (9.22 is the first release with `defineConfig`). Option names below were checked against the current typescript-eslint / ESLint docs.

```js
// eslint.config.mjs — ESLint v9 flat config. `npm run lint` = eslint . --max-warnings 0 && prettier --check .
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const BANNED = [
  { selector: 'ClassDeclaration, ClassExpression', message: 'No classes: state = discriminated union, behaviour = functions.' },
  { selector: 'TSEnumDeclaration', message: 'No enums: use a string-literal union.' },
  { selector: 'ForInStatement', message: 'No for…in: iterate Object.entries().' },
  { selector: 'LabeledStatement', message: 'No labels.' },
];

const GUARDRAILS = {
  complexity: ['error', 8], // classic variant: every `case`, `?.`, `&&`, `||`, default param counts
  'max-depth': ['error', 3],
  'max-lines': ['error', { max: 250, skipBlankLines: false, skipComments: false }],
  'max-lines-per-function': ['error', { max: 45, skipBlankLines: true, skipComments: true, IIFEs: true }],
  'max-params': ['error', 4],
  'max-nested-callbacks': ['error', 3],
  'no-nested-ternary': 'error',
  'no-else-return': ['error', { allowElseIf: false }],
  'no-param-reassign': 'error',
  'no-console': ['error', { allow: ['warn', 'error'] }],
  'no-restricted-syntax': ['error', ...BANNED],
  eqeqeq: ['error', 'always'],
  'prefer-const': 'error',
  'object-shorthand': 'error',
};

const STRICT_TS = {
  '@typescript-eslint/no-explicit-any': ['error', { fixToUnknown: true, ignoreRestArgs: false }],
  '@typescript-eslint/no-unsafe-argument': 'error',
  '@typescript-eslint/no-unsafe-assignment': 'error',
  '@typescript-eslint/no-unsafe-call': 'error',
  '@typescript-eslint/no-unsafe-member-access': 'error',
  '@typescript-eslint/no-unsafe-return': 'error',
  '@typescript-eslint/switch-exhaustiveness-check': ['error', {
    allowDefaultCaseForExhaustiveSwitch: false, requireDefaultForNonUnion: true, considerDefaultExhaustiveForUnions: false,
  }],
  '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports', fixStyle: 'separate-type-imports' }],
  '@typescript-eslint/consistent-type-exports': 'error',
  '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }], // docs: `as const` always allowed
  '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
  '@typescript-eslint/explicit-module-boundary-types': 'error',
  // Restate EVERY option: passing any option resets the rest to the rule's looser defaults.
  '@typescript-eslint/strict-boolean-expressions': ['error', {
    allowString: false, allowNumber: false, allowNullableObject: true, allowNullableBoolean: false,
    allowNullableString: false, allowNullableNumber: false, allowNullableEnum: false, allowAny: false,
  }],
  '@typescript-eslint/restrict-template-expressions': ['error', {
    allowNumber: true, allowAny: false, allowBoolean: false, allowNullish: false,
    allowRegExp: false, allowNever: false, allowArray: false,
  }],
  '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
  '@typescript-eslint/ban-ts-comment': ['error', { 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true, 'ts-check': false }],
  '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
  '@typescript-eslint/no-shadow': 'error',
};

const layer = (group, message) => ({ 'no-restricted-imports': ['error', { patterns: [{ group, message }] }] });

export default defineConfig(
  { ignores: ['dist*/**', 'coverage/**', 'qa-artifacts/**', 'playwright-report/**', 'test-results/**', 'art-src/**', 'public/**'] },
  { linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' } }, // eslint-disable comments are inert
  {
    files: ['**/*.ts'],
    extends: [js.configs.recommended, tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: { ...GUARDRAILS, ...STRICT_TS },
  },
  { files: ['**/*.d.ts'], rules: { '@typescript-eslint/consistent-type-definitions': 'off' } }, // global augmentation needs `interface`
  { files: ['src/**/*.ts'], rules: { 'no-restricted-globals': ['error', 'process', 'require'] } },
  {
    files: ['src/core/**/*.ts', 'src/content/**/*.ts'], // PURE LAYER
    rules: {
      ...layer(['../view/*', '../platform/*', '../main'], 'core/ and content/ are pure: import only core/ and content/.'),
      'no-param-reassign': ['error', { props: true }],
      'no-restricted-globals': ['error', 'process', 'require', 'window', 'document', 'navigator', 'localStorage',
        'performance', 'requestAnimationFrame', 'setTimeout', 'setInterval', 'fetch', 'Image', 'Audio'],
      'no-restricted-properties': ['error',
        { object: 'Math', property: 'random', message: 'Seeded RNG only (core/daily.ts).' },
        { object: 'Date', property: 'now', message: 'Time enters core only via tick(dt).' }],
      'no-restricted-syntax': ['error', ...BANNED,
        { selector: "NewExpression[callee.name='Date']", message: 'No Date in core: pass the UTC day in the action.' }],
    },
  },
  { files: ['src/view/**/*.ts'], rules: layer(['../platform/*', '../main'], 'view/ renders state; only main.ts wires platform/.') },
  { files: ['src/platform/**/*.ts'], rules: layer(['../view/*', '../core/model', '../main'], 'platform/ is I/O only.') },
  { files: ['**/*.mjs'], extends: [js.configs.recommended], languageOptions: { globals: globals.node }, rules: GUARDRAILS },
);
```

### 3.2 `tsconfig.json` — one project, so the literal gate `npx tsc --noEmit` also covers tests and configs

```jsonc
{
  "compilerOptions": {
    "target": "ES2022", "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "module": "ESNext", "moduleResolution": "bundler", "moduleDetection": "force",
    "types": ["vite/client", "node"], "noEmit": true, "skipLibCheck": true,
    "isolatedModules": true, "verbatimModuleSyntax": true, "erasableSyntaxOnly": true,
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noPropertyAccessFromIndexSignature": true,
    "noImplicitReturns": true, "noImplicitOverride": true, "noFallthroughCasesInSwitch": true,
    "noUnusedLocals": true, "noUnusedParameters": true,
    "allowUnreachableCode": false, "allowUnusedLabels": false,
    "noUncheckedSideEffectImports": true, "forceConsistentCasingInFileNames": true
  },
  "include": ["src", "tests", "vite.config.ts", "vitest.config.ts", "playwright.config.ts"]
}
```

Consequences: `vite.config.ts` reads `process.env['VITE_PORTAL']` (bracket access); fonts load via `@import` in CSS (not side-effect TS imports); `src/` uses `window.setTimeout` (returns `number`). `src/env.d.ts` holds `/// <reference types="vite/client" />` plus `declare global { interface ImportMetaEnv {…}; interface Window { CrazyGames?: { SDK?: CgSdk }; __QA__?: QaApi } }`.

### 3.3 `package.json` deltas

```jsonc
"scripts": {
  "lint": "eslint . --max-warnings 0 && prettier --check .",
  "format": "prettier --write . && eslint . --fix",
  "test:unit": "vitest run",
  "test:e2e": "vite build --mode qa --outDir dist-qa && playwright test",
  "gate": "npm run lint && npx tsc --noEmit && npm run test:unit && npm run test:e2e",
  "build": "tsc --noEmit && vite build",
  "build:cg": "tsc --noEmit && vite build --mode crazygames --outDir dist-crazygames",
  "build:cg-basic": "tsc --noEmit && vite build --mode crazygames-basic --outDir dist-crazygames-basic",
  "art:depth": "node scripts/art/depth.mjs", "art:grid": "node scripts/art/grid.mjs",
  "art:uv": "node scripts/art/uv.mjs", "art:zones": "node scripts/art/zones.mjs", "art:check": "node scripts/art/check.mjs"
},
"devDependencies": { "eslint": "^9.22.0", "@eslint/js": "^9.22.0", "typescript-eslint": "^8.26.0", "globals": "^16.0.0",
  "prettier": "^3.5.0", "@types/node": "^24.0.0", "typescript": "~5.9.3", "@huggingface/transformers": "^3.5.0" /* + existing */ },
"dependencies": { "@fontsource/playfair-display": "^5", "@fontsource/special-elite": "^5" } // drop Bangers + Fredoka
```

- Version floors are known-good; carets stay on ESLint 9 and typescript-eslint 8; TS stays on 5.9 (typescript-eslint 8 requires TS < 6).
- `.prettierrc.json`: `{ "printWidth": 120, "singleQuote": true, "trailingComma": "all" }`. `.prettierignore`: `dist*`, `public`, `art-src`, `*.css` (compact CSS by convention), `src/content/zones.gen.ts` (generated, one zone per line). LOC budgets assume prettier's output.
- v1 had no lint at all, and the repo has `npm run build` = `tsc --noEmit && vite build` already; the e2e webServer keeps `vite preview --outDir dist-qa`, which `test:e2e` now builds first (v1 relied on a stale prebuilt `dist-qa`).

### 3.4 `tests/unit/hygiene.test.ts` — makes the budgets mechanical

```ts
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const lines = (f: string): number => readFileSync(f, 'utf8').trimEnd().split('\n').length;
const SRC = walk('src');
const HATCH = new RegExp(['eslint', '-disable|@ts-(ignore|expect-error|nocheck)'].join('')); // split so it can't match itself
const LOCKS = { 'eslint.config.mjs': '<sha256>', 'tsconfig.json': '<sha256>' } as const;

test('LOC: every src file ≤ 250 and src total ≤ 2,600', () => {
  for (const f of SRC) expect(lines(f), f).toBeLessThanOrEqual(250);
  expect(SRC.reduce((n, f) => n + lines(f), 0)).toBeLessThanOrEqual(2600);
});
test('zero escape hatches in src/, tests/, scripts/', () => {
  expect([...SRC, ...walk('tests'), ...walk('scripts')].filter((f) => HATCH.test(readFileSync(f, 'utf8')))).toEqual([]);
});
test('zero stickers: each case ships exactly its 6 painted images', () => {
  expect(existsSync('public/shared')).toBe(false);
  for (const c of readdirSync('public/cases'))
    expect(readdirSync(join('public/cases', c)).sort()).toEqual(
      ['depth.webp', 'open-1.webp', 'open-2.webp', 'open-3.webp', 'plate.webp', 'uv.webp']);
});
test('guardrail files are hash-locked', () => {
  for (const [file, hash] of Object.entries(LOCKS))
    expect(createHash('sha256').update(readFileSync(file)).digest('hex'), file).toBe(hash);
});
```

### 3.5 Agent contract (paste into `CLAUDE.md` / agent briefs)

1. `npm run gate` green before every commit. No exceptions, no partial gates.
2. Never edit `eslint.config.mjs`, `tsconfig.json`, `tests/unit/hygiene.test.ts`; they are hash-locked, so any change is an explicit, reviewable act needing user approval.
3. No new runtime dependencies (fonts only). No classes, enums, `any`, `as`, `!`, `@ts-*`, `eslint-disable`.
4. `core/` and `content/` are pure: no DOM, no time, no `Math.random`; all randomness from seeds; all time from `tick(dt)`.
5. Never composite cut-out images onto a scene. Zones come only from the vision pipeline (§4.5).
6. Over budget → cut a feature or simplify before asking for more lines. Every switch ≤ 6 cases; bigger dispatch = nested union or lookup table.

---

## 4. Painted-In Scene & Cold-Open Pipeline

### 4.1 Pipeline per case (6 images, 0 sprites)

```
generate plate ×4 ─► rubric pick ─► 2× upscale ─► prep (2560×1440) ─► plate.webp
       │
       └─► UV/dark EDIT of the chosen plate ─► art:uv alignment gate ─► uv.webp
art:depth (Depth Anything V2 small) ─► depth.webp (640×360)
art:grid ─► VISION 1 (coarse cells) ─► VISION 2 (fine bbox) ─► art:zones ─► VISION 3 (verify crops) ─► zones.gen.ts
panels: open-1 (incident) · open-2 (4-portrait lineup) · open-3 (detective; cast reference sheet as input)
```

**Generator requirement:** 16:9 at ≥ 2K plus reference-image editing that preserves layout (e.g. Gemini 3 Pro Image or equivalent). **Never put competitor game titles or artist names in prompts** — describe the style. Paint first, map later: the clue list is finalised from what is actually painted; missing story evidence is **inpaint-edited into** the plate, never pasted.

### 4.2 Style lock — scene (append verbatim)

```
lush painterly hidden-object mystery scene, premium hand-painted digital illustration, soft visible brushwork
with gouache and oil texture, cinematic chiaroscuro: warm tungsten lamplight and candlelight against cool
moonlit blue shadows, volumetric light shafts with floating dust, rich jewel-tone palette of {PALETTE},
densely layered cozy clutter on every surface (60+ distinct small period objects: books, letters, frames,
candlesticks, teacups, fabrics, trinkets, plants), every object painted in the same light, perspective and
texture as its surroundings with matching soft cast shadows and natural partial occlusion, objects tucked
behind, under and inside other objects, clear 2.5D stage depth (dark foreground framing elements, furnished
midground, deep background), eye-level three-quarter interior view from standing height, 35mm lens feel,
vertical lines vertical, 16:9, no people, no animals, no readable text, no logos, no watermark, no UI,
no outlines around objects, no ink lines, no cel shading, no sticker-like isolated objects, no floating
objects, no white halos, no blood, no weapons
```

`{PALETTE}`: manor "emerald, oxblood and brass" · express "midnight blue, mahogany and gold" · masquerade "crimson, black lacquer and gilt" · lighthouse "storm teal, slate and lamp amber".

**Target clause grammar** (one per clue — this is what makes clues painted-in):
`({n}) {object + 2 visual descriptors}, {small | very small}, {exact location relative to a named furniture piece}, {light/occlusion cue}; only one {object} in the entire scene`
Spread rule: 12–16 targets over a 4×3 region grid, ≤ 2 per region; eye items 1.2–4 % of image width, loupe items 0.5–1 %; ≥ 30 % of each target occluded or shadowed but silhouette recognisable.

**Case 1 (Manor) brief:** storm-lit private study at midnight — rain-streaked window (left), emerald velvet curtains, carved mahogany desk with open ledger (right midground), half-played chess table (centre), marble fireplace with cluttered mantel, floor-to-ceiling bookcases, brass-dial wall safe ajar. Targets: (1) chipped porcelain cocoa cup on its side by the chessboard (**Exhibit A**) · (2) gold pocket watch open on the ledger, stopped at 11:52 · (3) black chess knight fallen on the rug by the table leg · (4) wire reading glasses folded on the ledger · (5) silver letter opener half under a stack of letters · (6) red wax-seal stamp on the mantel beside the clock · (7) rolled blueprint tied with string in the umbrella stand · (8) ring of iron keys hanging from the desk-drawer lock · (9) teaspoon on a saucer on the side table · (10) white feather quill in the inkwell · (11) porcelain pill box on the windowsill · *very small:* (12) dried lavender sprig caught in the rug fringe · (13) pearl cufflink beside the desk leg.

**Selection rubric** (1–5; accept average ≥ 4, nothing < 3): density · integration (shared light/shadow/occlusion; no outline or halo) · phone readability (distinct silhouettes, no look-alike duplicates) · depth layering · mood · PEGI-12 cleanliness.

### 4.3 UV / dark-scene edit + 1:1 alignment gate

**Edit prompt** (input = chosen `plate.png`):
```
Using this exact image as the base, keep the SAME framing and keep every object, edge, size and position
exactly where it is — do not add, remove, move or redraw anything. Change ONLY the lighting: the room is dark
and lit solely by an ultraviolet blacklight — deep indigo and violet shadows, faint violet rim light on
surfaces, white paper and fabric glowing pale blue. Add vivid fluorescent cyan-green glowing marks ONLY at:
(a) a smeared handprint on the brass wall-safe door; (b) a trail of shoe prints across the rug from the window
to the bookcase; (c) droplets around the toppled cocoa cup; (d) faint scrawled digits on the desk blotter;
(e) a smudge on the spine of one red book on the middle shelf. Nothing else glows.
```

**`npm run art:uv -- manor`:**
1. Sobel edge maps of both images at 640×360; brute-force normalised cross-correlation over ±8 px shifts.
2. **PASS** (|dx|,|dy| ≤ 1 px at 640 ⇒ ≤ 4 px at master, NCC ≥ 0.55) → the edit is the base.
3. **FAIL** → automatic fallback base built from the plate: brightness × 0.16 + violet tint + 20 % violet Sobel rim (aligned by construction).
4. **Always:** composite the edit's pixels inside feathered `trace` / Exhibit-B ellipses (1.8× radius) over the base → glow exists exactly at verified zones and nowhere else, so nothing glows that isn't tappable.

### 4.4 Depth
`npm run art:depth -- manor` → `onnx-community/depth-anything-v2-small` via `@huggingface/transformers` (CPU) → normalise near = white → 1.2 px blur (softens tearing at depth edges) → 640×360 WebP ≤ 40 KB. Replaces v1's fake vertical-ramp + luminance heuristic.

### 4.5 Vision-verified hotspot grid (runbook)

| Step | Command / action | Output |
|---|---|---|
| 1 | `npm run art:grid -- manor` | `art-src/manor/grid/coarse.png` (16×9 grid, columns A–P, rows 1–9, 35 % lines, labels on all edges) + `uv_coarse.png` |
| 2 | **Vision pass 1** (agent reads the PNG): *"For each target below, list the grid cells containing it or NOT FOUND, and whether it is recognisable, unique in the scene, and painted-in (shares the scene's light and shadow; no outline, halo or sticker look). Return JSON."* | cells per target |
| 3 | `npm run art:grid -- manor --fine` | per-target 3×3-cell crop at 2× with a 24×24 sub-grid |
| 4 | **Vision pass 2**: *"Return the bounding box [x0,y0,x1,y1] of the {label} in sub-grid units."* | `zones.draft.json`: `{id,label,kind,need,exhibit?,bbox(px),confidence}` |
| 5 | `npm run art:zones -- manor` | ellipse = bbox centre, half-extent × 1.1; `z` = median depth in ellipse; checks: inside plate, no extent overlap, loupe items ≤ 1 % width, traces only on UV layer; writes `verify/sheet.png` (exact Polaroid crops, labelled) + `verify/overlay.png` |
| 6 | **Vision pass 3** on `sheet.png`: *"Is each crop unmistakably the labelled object as the dominant subject? Unique? Painted-in?"* | fix loop: adjust bbox, or inpaint-edit the plate (never paste) |
| 7 | `npm run art:zones -- manor --write` + human sign-off `art-src/manor/VERIFIED.md` | `src/content/zones.gen.ts`, one zone per line |

Generated line: `{ kind: 'exhibit', id: 'cocoa-cup', label: 'Porcelain cocoa cup', need: 'eye', exhibit: 'A', hit: [0.412, 0.633, 0.021, 0.018], z: 0.71 },`
Touch slop is **not** baked into data: the view passes `slop = 22 CSS px / (scale·W)` per tap, and `hitZone` picks the *best* normalised distance, so near-misses between neighbours resolve deterministically.

### 4.6 Runtime visuals — one shader, zero stickers

**`view/plateGl.ts`** — full-screen triangle (`gl_VertexID`, no buffers), 3 textures, 1 draw call, DPR capped at 1.5, mipmapped textures, `webglcontextlost` → swap to `plate2d.ts`.

```glsl
#version 300 es
precision highp float;
uniform sampler2D uPlate, uUv, uDepth;
uniform vec4 uView;            // plate-UV rect of the screen: x0, y0, w, h
uniform vec2 uRes, uShift;     // canvas px; parallax = tilt · amp (plate-UV)
uniform vec3 uLens;            // centre (plate-UV), radius (plate-UV x-units)
uniform int uLensKind, uLights;// lens: 0 off · 1 loupe · 2 uv
uniform float uDark, uTime, uFlash;
uniform vec4 uLight[6];        // xy, radius, intensity × flicker (computed on CPU)
uniform vec3 uLightRgb[6];
out vec4 frag;
const float ASPECT = 16.0 / 9.0, FOCUS = 0.55, MAG = 2.5;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec2 s = gl_FragCoord.xy / uRes;
  vec2 p = uView.xy + vec2(s.x, 1.0 - s.y) * uView.zw;
  float d = length((p - uLens.xy) * vec2(1.0, 1.0 / ASPECT));
  float inLens = uLensKind == 0 ? 0.0 : 1.0 - smoothstep(uLens.z * 0.96, uLens.z, d);
  if (uLensKind == 1 && inLens > 0.5) p = uLens.xy + (p - uLens.xy) / MAG;      // optical 2.5× loupe
  vec2 q = clamp(p - uShift * (texture(uDepth, p).r - FOCUS), 0.0005, 0.9995); // depth parallax
  vec3 day = texture(uPlate, q).rgb, uv = texture(uUv, q).rgb;
  float beam = uLensKind == 2 ? inLens : 0.0;                                   // UV lamp
  vec3 col = mix(mix(day, uv, beam), uv * 0.22, uDark * (1.0 - beam));        // blacklight hunt
  for (int i = 0; i < 6; i++) {
    if (i >= uLights) break;
    float k = 1.0 - smoothstep(0.0, uLight[i].z, length((q - uLight[i].xy) * vec2(1.0, 1.0 / ASPECT)));
    vec2 g = q * vec2(220.0, 124.0) + vec2(uTime * 0.7, -uTime * 1.3);         // drifting dust motes
    float mote = step(0.992, hash(floor(g))) * smoothstep(0.5, 0.0, length(fract(g) - 0.5));
    col += (day * uLight[i].w * k * k + mote * k * 0.5) * uLightRgb[i] * (1.0 - uDark);
  }
  frag = vec4(col * (1.0 + uFlash), 1.0);                                       // lightning / camera flash
}
// vertex: vec2 v = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(v * 2.0 - 1.0, 0.0, 1.0);
```

Flicker on CPU per light: candle `0.88 + 0.12·sin(11t+i)·cos(7.3t)`; storm = `uFlash` spike 0→0.6 decaying over 250 ms every 6–14 s + `thunder` sfx (cosmetic, view-side). Parallax amp ±10 px desktop / ±7 px mobile at master scale, 0 under `motion: 'reduced'` and in QA `freeze=1`. Tilt = smoothed pointer offset (desktop) or slow Lissajous idle (touch). The loupe bezel (brass ring + faint chromatic rim) and UV beam halo are CSS rings in `fx.ts`.

**Tap feedback (`view/fx.ts`, DOM/CSS only, zero sprite assets):**
1. **Gold forensic ring** — two concentric `#E8B04A` rings scale 0.4→1.4 and fade over 520 ms + 8 spark dots; `find` sfx (shutter + chime). Miss = soft dust puff + `miss`.
2. **Polaroid Evidence Snapshot** — 132×156 card; the photo is `background-image: url(plate.webp)` with `background-size: W·k px H·k px; background-position: −x0·k px −y0·k px` (crop = square around the ellipse × 1.6, `k = 116/crop`). Pop (scale .3→1, −8°, 180 ms) → WAAPI flight to its tray slot (420 ms) → settles as the slot thumbnail, label struck through. Same decoded image as the GL texture: zero extra bitmaps, zero canvas readback.
3. **Evidence tag** (exhibits only) — translucent glass label (`rgba(18,14,10,.55)` + `backdrop-filter: blur(6px)` + 1 px gold border + gold pin dot): "EXHIBIT A · Porcelain cocoa cup", pinned in plate space inside a `#pins` layer transformed with the camera (counter-scaled via `--inv`) and parallax-shifted via `calc(var(--px) * (var(--z) - .55))`.
4. **Hound** — pulsing paw-print ring at the target. **Flash** — 120 ms white flash + `uFlash`, then one glint ring per unfound target.
5. **QA only** (`?qa=1&zones=1`) — ellipses drawn over the scene for screenshot verification.

**`view/plate2d.ts` fallback (45 LOC):** `drawImage` of the camera rect; UV/blacklight = clipped circle drawing `uv.webp`; loupe = clipped circle drawing a 1/2.5 source rect; no parallax (view passes `shift = 0`, so hits stay exact).

### 4.7 Asset budgets (`public/cases/<id>/`)

| File | Spec | Budget |
|---|---|---|
| `plate.webp` | 2560×1440, q82 | ≤ 900 KB |
| `uv.webp` | 2560×1440, q78 (mostly dark) | ≤ 450 KB |
| `depth.webp` | 640×360 grey, q85 | ≤ 40 KB |
| `open-1/2/3.webp` | 1600×900, q78 | ≤ 160 KB each |

Per case ≤ 1.9 MB; 4 cases ≤ 7.6 MB. Shared: `ui/tiles.webp` (7 painted 128 px icons: 6 gems + prism, ≤ 40 KB); audio ≤ 2.5 MB. **Initial download** before first `gameplayStart` (title + case-1 panels + JS/CSS/fonts + core SFX): target ≤ 2.5 MB, gate 4 MB (CrazyGames mobile limit 20 MB). Case-1 plate/uv/depth stream during the cold open; cases 2–4 prefetch after first `gameplayStart`. Total build ≤ 12 MB, ≤ 120 files.

### 4.8 Cold open — In Media Res, 12.5 s, skippable, zero walls of text

**Timing:** P1 0–4.0 s · P2 4.0–8.0 s · P3 8.0–11.5 s · iris-dive 11.5–12.5 s. **Motion:** CSS Ken Burns (scale 1→1.08 toward `panel.focus`); captions type on (≤ 14 words); P1 lightning flash + thunder; P2 name plates slide in under each portrait; P3 pushes into the flashlight circle, then the scene canvas is revealed through an expanding `clip-path: circle()` from the same point — the cold open *becomes* the crime scene. Tap = next panel; "Skip ▸▸" from frame 0; music sting on P3.

**Panel style lock:**
```
cinematic painterly cutscene panel for a cozy murder-mystery game, same hand-painted gouache-and-oil technique
as the scenes, dramatic chiaroscuro, rain and lightning glow, elegant 1930s-inspired fashion, expressive but
realistic proportions (not chibi, not cartoon), no blood, no weapons, no corpses, no readable text, no logos, 16:9
```
**Panel 2 composition rule** (reused by the deduce board): *"four separate oval portrait frames side by side on a dark damask wall, each frame centred in its own quarter of the image width, each showing one person from the chest up"* → cards crop with `background-size: 400% auto; background-position-x: 0 / 33.33 / 66.67 / 100 %`. **Panel 3** always receives the Iris & Biscuit reference sheet as an image reference.

| Case | P1 — The Incident | P2 — The Suspects | P3 — The Detective → dive |
|---|---|---|---|
| **Manor** "The Sleeping Billionaire" | Lightning; Augustus Thornwick slumped asleep over his chessboard, cocoa spilled, wall safe ajar, clock at 11:52. *"Thornwick Manor, 11:52 PM. A birthday toast… then a sleep no one can wake him from."* | Celeste Thornwick · Mr. Pell · Dr. Ellery Marsh · Victor Crane. *"Four guests. Four motives. One spiked cup of cocoa."* | Iris & Biscuit in the rain-soaked doorway, flashlight on the study. *"Nobody leaves this manor until the truth does."* |
| **Express** "Vanished Between Stations" | Snowstorm; sleeper corridor, a locked compartment, an empty violin case on the berth. *"The Nightingale Express, 2:10 AM. Odette Lark played her encore… then vanished from a locked compartment."* | Conductor Ambrose Kettle · Margaux Fenn (rival violinist) · Felix Dorran (her agent) · Hettie Pryce (novelist). *"Her violin is gone. Four passengers had a reason."* | Iris boards at a moonlit platform, Biscuit sniffing the rails. *"Trains keep schedules. So do liars."* |
| **Masquerade** "The Crimson Mask Heist" | Masked waltz; an open vault, an empty velvet cushion, a guard dozing over his tea. *"The Aurelian Gala, midnight. The waltz ended. The Heart of Saffron was gone."* | The Fox · The Swan · The Raven · The Stag (masked; unmasked at BUSTED). *"Four masks. One thief."* | Iris lowers her own mask in the ballroom doorway. *"Masks hide faces. Not habits."* |
| **Lighthouse** "The Keeper Who Vanished" | Storm; a dark lamp room, a torn logbook, a ship's lights perilously close to the rocks. *"Gullrock Light, 1:40 AM. The lamp went dark. The keeper vanished."* | Tobias (apprentice) · Captain "Red" Marlowe · Inspector Harriet Cole · Maud Wren (keeper's sister). *"Four people on the island. One wanted the light out."* | Iris climbs the spiral stair with a lantern, Biscuit ahead. *"Every storm leaves a trail."* |

### 4.9 Cast & PEGI-12 (CrazyGames-safe)
- **Detective Iris Vale** — thirties, sharp auburn bob, emerald wool trench with brass buttons, cream scarf, silver loupe on a chain, brass flashlight; warm, wry, unflappable. **Biscuit** — droopy-eared bloodhound, emerald collar tag (carried over from v1; powers the Hound skill). Generate once: `art-src/cast/iris_biscuit_ref.png` (turnaround + 4 expressions).
- **Recommended working title:** *BUSTED! Midnight Mysteries* (keeps v1's brand and the BUSTED stamp climax; user to confirm).
- **PEGI-12 rules:** no deaths, bodies, blood or weapons aimed at anyone; poison = sleeping draught (the victim wakes); disappearances end with the person found safe; drinks = cocoa, tea, water; no smoking, gambling or real brands. Stakes come from storms, shadows, music and the ticking clock.

---

## 5. The Hybrid Core Loop (Hidden Object × Evidence Crush × Forensic Micro-Games)

### 5.1 One beat grammar for every case

`coldOpen → hunt(day, 8, must A) → examine(A) → lab → hunt(blacklight, 5, must B) → examine(B) → accuse`

The same painting is played twice: once in lamplight, once as the dark UV scene. Each examine/lab beat reveals one **trait** of the culprit; the deduce board shows every suspect's traits and the growing culprit profile. `content.test.ts` enforces that the field narrows **4 → 3 → 2 → 1** and ends on `culprit`.

**Manor trait matrix (reveal order: dust → lab → tumbler):**

| Suspect | left-handed | lavender water | study key |
|---|---|---|---|
| Celeste Thornwick (heiress) | – | ✓ | – |
| Mr. Pell (butler) | ✓ | – | ✓ |
| Dr. Ellery Marsh (physician) | ✓ | ✓ | – |
| **Victor Crane** (partner, culprit) | ✓ | ✓ | ✓ |

Accuse: tap a card → "Accuse Victor Crane?" → **BUSTED!** stamp slam + 2-line reveal. A wrong accusation costs a star and stamps "ALIBI CHECKS OUT" on that card.

### 5.2 First 15-minute CrazyGames session

| Clock | Beat | Player verb | Intent |
|---|---|---|---|
| 0:00–0:04 | Boot → Title | tap "Open Case File" | ≤ 2.5 MB before `gameplayStart` |
| 0:04–0:16 | Cold Open (Manor) | watch / tap / skip | hook in 12 s: incident → suspects → detective |
| 0:16–2:20 | Day hunt: 8 targets incl. Exhibit A | tap, pan, pinch; coach marks introduce Loupe at target 4 and UV at target 6 | core HOG; par 150 s |
| 2:20–2:40 | Examine A: Fingerprint Dusting | rub | tactile palate cleanser → trait 1 |
| 2:40–4:10 | Lab: Toxicology — collect 14 Vials in 20 moves | swap | seeded board guarantees a first 4-match (teaches Line Laser) → trait 2 |
| 4:10–5:15 | Blacklight hunt: 5 traces incl. Exhibit B | sweep the beam | same painting, new eyes |
| 5:15–5:35 | Examine B: Brass Tumbler | timing taps | → trait 3 |
| 5:35–6:05 | Accuse | tap the matching suspect | BUSTED → `happytime()` |
| 6:05–6:25 | Result | stars; optional rewarded +1 every skill | `gameplayStop` |
| 6:25–12:30 | Case 2 (Express) | same grammar; Shred + Dust; Lab = unlock | variety via micro/lab mix |
| 12:30–12:50 | Result 2 → Next | first eligible **midgame ad** | natural break, ≥ 180 s rule |
| 12:50–15:00 | Case 3 cold open + day hunt, or Daily Remix | — | session-end hook: "Case 3 unlocked" |

≈ 6 min per case → 4 launch cases ≈ 24 min of story, plus the Daily Remix (~4 min) as the return hook.

### 5.3 Four launch cases + Daily Remix

| Case | Painting | Exhibit A → examine → trait | Lab (Evidence Crush) → trait | Exhibit B (UV) → examine → trait | Culprit · ending |
|---|---|---|---|---|---|
| 1 **Manor** (tutorial) | storm-lit study | cocoa cup → **Dust** → left-handed | Toxicology: collect 14 Vials / 20 moves → lavender water | handprint on the safe → **Tumbler** → study key | Victor Crane; Augustus wakes at dawn, furious and very much alive |
| 2 **Express** | night lounge car, snow | torn note → **Shred** ("Baggage car · 2:15 · bring the case") → green ink | Locked violin case: break 6 locks / 20 moves → rosin on gloves | glowing door handle → **Dust** → signet ring | Felix Dorran (agent, insurance debts); Odette found safe in the baggage car |
| 3 **Masquerade** | gala ballroom by the vault | display-case lock → **Tumbler** → knew the combination | Sealed vault orders: collect 12 Seals / 18 moves → satin gloves | invisible-ink dance card → **Shred** → swan-feather mask | The Swan (Lady Seraphine Ashdown); the ruby is sewn into her mask's lining |
| 4 **Lighthouse** | lamp room + keeper's quarters | torn logbook page → **Shred** → signs "C." | Logbook strongbox: break 8 locks / 22 moves → paid by smugglers | glowing rope fibres on the oil-store door → **Tumbler** → oil-store key | Inspector Harriet Cole; keeper Amos Wren found safe in the oil store |

**Daily Remix** (unlocked after Case 1; one per UTC day): `dailyPlan(day, solved) → { caseId: solved[dayIndex % n], seed: fnv1a(day), remix }` with `remix ∈ { 'blackout' (both hunts dark; eye targets visible only in the beam), 'rush' (par × 0.7) }`. Fresh seeded target lists and lab board; streak counter; reward +1 every charge. Each painting is reused in many verified configurations, so no scene ships rushed.

### 5.4 Four dual-use Detective Skills

| Skill | Hidden-object scene | Evidence Crush | Cost |
|---|---|---|---|
| **Loupe** | hold/toggle 2.5× optical lens; `need: 'loupe'` micro-clues only tappable inside it | **Magnify**: tapped tile → Line Laser | free in scenes · 1 charge in lab |
| **UV Lamp** | violet beam shows the aligned UV plate; `need: 'uv'` traces tappable inside it | **Prism**: tapped tile → UV Prism | free in scenes · 1 charge in lab |
| **Hound** (Biscuit) | sniffs the nearest unfound target: paw-print pulse for 6 s | **Fetch**: clears the tapped tile's row | 1 charge |
| **Flash** | freezes the par clock 8 s; every unfound target glints once | **Flashbulb**: 3×3 blast at the tapped tile | 1 charge |

Loupe and UV stay free in scenes because charging for them would let a player soft-lock a hunt.

### 5.5 Evidence Crush — rules (~225 LOC total)

- **Board:** 7×7; tiles Key, Vial, Magnifier, Wax Seal, Case File, Badge (one painted atlas, `ui/tiles.webp`). Swap adjacent by tap-tap or swipe; a swap that makes no match bounces back and costs no move.
- **Specials:** 3 in a line → clear · 4 in a line → **Line Laser** (clears the row for a horizontal run, the column for a vertical one) · L/T shape → **Flashbulb Bomb** (3×3) · 5 in a line → **UV Prism** (colourless; swapped with any tile it clears that colour; prism + prism clears the board).
- **Resolution:** pivot = the swapped cell if it is in the run, else the run's middle. Blasts chain through specials; cascades repeat until stable, each step pitching the `match` sfx up. No valid move left → seeded reshuffle ("Files reshuffled").
- **Goals:** `collect` counts the gem cleared by any means; `unlock` = locked tiles can't be swapped, and a lock breaks when its cell clears.
- **Fail:** out of moves → `labFailed` (Retry with a fresh board, free; or +5 moves via rewarded ad).
- **Purity:** `swap()` returns a new `LabState` whose `frames` hold each intermediate grid; `view/board.ts` tweens tiles by stable `id` between frames (120 ms per frame, gravity ease). Loop: `runs → specials → expand blasts → clear → settle(seeded refill)` until `runs` is empty.

### 5.6 Forensic micro-games (15 s each, ~70 LOC each = logic + view)

| Game | Verb | Pure state | Win | View |
|---|---|---|---|---|
| **Fingerprint Dusting** | drag the brush (Ø 48 px) over the evidence crop | brushed cells of a 16×10 grid; the print covers ~60 cells | ≥ 85 % of print cells brushed | mask canvas with `destination-out` strokes over grey powder; procedural whorl glows gold on win; "MATCH: LEFT THUMB" |
| **Brass Safe Tumbler** | tap as the active ring's notch passes the top pin | active ring 0–2; 3 angles turning at 90 / −130 / 170 °/s | all 3 rings locked (±12° tolerance; a miss costs 1.5 s and rattles) | 3 concentric brass-gradient rings drawn with arcs over the safe crop |
| **Shredded Note** | tap two strips to swap them | permutation of 6 + held index (seeded, never solved at start) | strips in order | note text rendered once to an offscreen canvas (Special Elite on a paper gradient), sliced into 6 strips |

A timeout restarts the same game instantly with a new seed (cozy, no fail screen). On success the reveal line types out and the trait chip flies to the culprit profile.

### 5.7 Stars, charges, ads, CrazyGames SDK v3

- **Stars:** 3 − (any hunt over par) − (any wrong accusation), minimum 1. Lab retries and micro restarts are free.
- **Charges:** start Hound 3, Flash 3, Loupe 2, UV 2. First solve: +2 Hound, +2 Flash, +1 Loupe, +1 UV. 3★ replay, daily, or result-screen rewarded ad: +1 each.

| Ad placement | Type | Condition | Free alternative |
|---|---|---|---|
| Result → Next case | midgame | ≥ 2 cases solved ever; `adCooldown` ≤ 0 (180 s since boot or last ad); not straight after a rewarded ad | — |
| Result screen | rewarded: +1 every skill | once per result; hidden when `!canRewarded()` | Next / Menu |
| Lab Failed | rewarded: +5 moves | once per lab | Retry |
| Cold open, hunts, examine, lab, accuse | none | never | — |

| Moment | SDK call |
|---|---|
| Boot | `await SDK.init()` (3 s timeout); `environment === 'disabled'` → standalone; `game.loadingStart()` |
| Title interactive | `game.loadingStop()` |
| `isLive` false → true | `game.gameplayStart()`; the first one schedules prefetch of cases 2–4 after 1.5 s |
| `isLive` true → false (pause, ad, labFailed, result, title, tab hidden) | `game.gameplayStop()` |
| BUSTED | `game.happytime()` via the `happy` effect |
| Any ad | `ad.requestAd(type, { adStarted → overlay 'ad' + mute; adFinished / adError → resume })`; `adblock` / `adsDisabled` → hide rewarded UI |
| Portal mute | `game.settings.muteAudio` + `addSettingsChangeListener` → mute source `'portal'` |
| Saves | `data.getItem / setItem('busted_v2')` (Data module; ~1 KB of the 1 MB cap); `localStorage` when standalone |
| Auth change | `user.addAuthListener` → reload save → `nav: title` |
| Never | fullscreen button, external links, Esc bindings (pause = P / button / tab hidden), ads during play |

`build:cg-basic` (`VITE_ADS=off`) makes `canRewarded()` false, so the Basic Launch build shows zero ad UI.

---

## 6. File-by-File V2 Map & Phased Execution

### 6.1 File map (31 files; every file ≤ 250 LOC; budget total 2,497; hard gate 2,600)

| File | LOC | Owns |
|---|---|---|
| `src/main.ts` | 70 | boot (sdk → save → init → stage), RAF loop (dt clamp 50 ms), `dispatch`, effect runner, derived SDK/music/save sync, visibility, QA hook (`VITE_QA`) |
| `src/env.d.ts` | 20 | Vite env + `Window` augmentation (`CrazyGames`, `__QA__`) |
| `src/styles.css` | 190 | tokens, layout (scene above tray), tray, cards, polaroid, ring, tag, cold open, stamp, overlays, reduced motion |
| `src/core/types.ts` | 125 | §2.1 |
| `src/core/model.ts` | 160 | `init`, `update`, beat flow (`enterBeat` / `advance` / `finish`), nav, pause, rewards, stars + save, `isLive` |
| `src/core/hunt.ts` | 125 | seeded target pick, lens, tap → `hitZone`, fumble, Hound / Flash, clock + par |
| `src/core/grid.ts` | 100 | runs, specials, blast chain, gravity + seeded refill, `hasMove`, shuffle |
| `src/core/lab.ts` | 55 | swap → cascade frames, goals, moves, armed skills, fail / retry |
| `src/core/mini.ts` | 100 | dust coverage, tumbler alignment, shred swaps, 15 s shell |
| `src/core/daily.ts` | 35 | `fnv1a`, pure `rand`, `shuffle`, `dailyPlan` |
| `src/content/cases.ts` | 15 | `CASES` tuple + `caseById` |
| `src/content/{manor,express,masquerade,lighthouse}.ts` | 4 × 58 | one `CaseSpec` each |
| `src/content/zones.gen.ts` | 80 | GENERATED by `art:zones`; never hand-edited |
| `src/view/dom.ts` | 35 | `h()`, escaping, action registry + delegated clicks |
| `src/view/stage.ts` | 60 | layers, `loadImage`, renderer pick (gl / 2d), per-frame routing, UI re-render on key change |
| `src/view/camera.ts` | 55 | `Camera`, cover-fit, pan / zoom clamp, `toPlate` / `toScreen`, tilt |
| `src/view/plateGl.ts` | 175 | §4.6 shader + init / upload / draw |
| `src/view/plate2d.ts` | 45 | Canvas2D fallback, same `Frame` input |
| `src/view/fx.ts` | 60 | ring, Polaroid flight, evidence tags, lens bezels, QA zone overlay |
| `src/view/board.ts` | 70 | Evidence Crush canvas: tween tiles by id through frames; tap / swipe → `LabAction` |
| `src/view/miniView.ts` | 110 | dust mask, tumbler rings, shred strips |
| `src/view/screens.ts` | 125 | title / case list + daily card, deduce board, result, pause, lab failed |
| `src/view/hud.ts` | 70 | hunt tray (labels + Polaroid slots), skill bar, par clock, lab goal / moves, micro timer |
| `src/view/coldOpen.ts` | 50 | 3 panels, captions, skip, iris dive |
| `src/view/input.ts` | 75 | pointer / touch / wheel / keys → camera + Actions (tap vs drag, pinch, lens drag, hold-loupe) |
| `src/platform/sdk.ts` | 110 | CrazyGames SDK v3 wrapper (§5.7) + standalone no-ops + QA log |
| `src/platform/save.ts` | 60 | `parseSave(unknown)`, `defaultSave`, load / store |
| `src/platform/audio.ts` | 90 | unlock on gesture, SFX buffers, MediaElement music / ambience loops, mute sources {user, portal, ad} |

Outside the `src/` budget, same lint: `tests/unit/{hygiene,hunt,grid,lab,mini,model,daily,content,save}.test.ts`, `tests/e2e/{boot,hunt,case1,sdk,webkit}.spec.ts`, `scripts/art/{prep,depth,grid,zones,uv,check}.mjs` (each ≤ 150 LOC); keep `env-check`, `size-report`, `package`.

### 6.2 Phases and hard gates

**Universal gate:** `npm run gate` = `npm run lint && npx tsc --noEmit && npm run test:unit && npm run test:e2e` (`test:e2e` builds `dist-qa` first).

| Phase | Lane | Deliverables | Tests added | Exit gate |
|---|---|---|---|---|
| **0 Snapshot & guardrails** | solo | `git add -A && git commit -m "chore: v1 snapshot" && git tag v1-final && git switch -c v2`; delete v1 `src/`, sticker assets, v1 art scripts; deps; eslint / tsconfig / prettier; `core/types.ts`; blank `main.ts` | `hygiene.test.ts`; boot smoke | gate green + canary: a file with an `eslint-disable` comment and a violation still fails lint (then delete it) |
| **1 Painted-scene proof (Manor)** | art lane, parallel with 2 | `scripts/art/*`; plate ×4 → pick; UV; depth; zones via §4.5; 3 panels; cast reference sheet | `npm run art:check -- manor` | **STOP-SHIP: user reviews plate, UV, contact sheet and overlay** before any other case art is generated |
| **2 Pure core** | code lane, parallel with 1 (fixture zones) | `core/*`, `content/manor.ts` | hunt (parallax + loupe inverse, gating, fumble, boosts) · grid (runs, 4 / L-T / 5 specials, chains, gravity determinism, `hasMove` / shuffle, cascade termination) · lab · mini · model (beat flow, stars, ad gating, `isLive`) · daily (90-day determinism) · content (4→3→2→1 narrowing, ids, zones) · save (garbage → default, round trip) | lint + tsc + unit |
| **3 Hunt vertical slice** | lanes merge | stage, camera, plateGl, plate2d, input, fx, hud, dom, main, styles, `platform/*` | e2e boot (0 console errors, no fullscreen, no rewarded on live screens) · hunt (real clicks at `__QA__.zoneAt()`, loupe / UV gating, Polaroid background = plate URL, zero sprite requests, one test at non-zero tilt) · webkit smoke · `?gl=0` fallback | full gate + 60 fps at 1080p; ≥ 50 fps under 4× CPU throttle |
| **4 Full Case 1** | code | board, miniView, coldOpen, screens | `case1.spec` (cold open → … → BUSTED via real input + QA dispatch for lab moves) · `sdk.spec` (mock SDK: loadingStart → loadingStop → gameplayStart order; stop on pause / result / labFailed; muteAudio → gain 0; happytime once; midgame only after 2 solves; initial bytes ≤ 4 MB) | full gate + 3 human playtests (desktop, phone landscape, tablet) with beat times within ±25 % of §5.2 |
| **5 Cases 2–4 + Daily** | 3 art lanes + 1 code lane | Phase-1 pipeline per case; content files; Daily Remix | `content.test` per case; `daily.test` | full gate + `art:check` for all cases + `npm run size` (initial ≤ 4 MB, total ≤ 12 MB, ≤ 120 files) |
| **6 Launch hardening** | solo | `build:cg` + `build:cg-basic`, adblock path, Data-module save across reload, auth change, 4 GB Chromebook check, covers + hover-video capture rewritten for `__QA__` | `store:verify` | full gate + `npm run build:cg && npm run build:cg-basic && npm run store:verify` |

### 6.3 Risks and mitigations

| Risk | Mitigation |
|---|---|
| The image edit drifts on the UV pass | alignment gate + constructed fallback (§4.3); glow limited to verified zones |
| A generated scene lacks or duplicates a clue | vision passes 1–3; inpaint-edit or regenerate; uniqueness clause in every target |
| Garbled AI text | no readable text in images; the shredded note is rendered with a font |
| Lint strictness slows agents | Phase 0 proves the §2.4 patterns; agents copy them |
| LOC overrun | hygiene test fails the build; cut features before raising budgets |
| Low-end GPUs / blocklisted WebGL | 1 draw call, DPR cap 1.5, Canvas2D fallback |
| Parallax / hit drift | shared `FOCUS` / `MAG` constants in shader and `hitZone`; e2e clicks real zone coordinates at non-zero tilt |

### 6.4 Not building (scope firewall)
Interrogation trees · decoys · gags · difficulty modes · skill tiers / shop / economy · achievements · leaderboards · portrait-specific layouts beyond cover-fit · localisation (English only) · voice acting.

### 6.5 Deviations from the brief (deliberate)
1. `ClueZone` also stores `z` (depth) next to `(x, y, rx, ry)` — required for parallax-exact hits; written automatically by `art:zones`.
2. Loupe and UV are free in scenes (charges could soft-lock a hunt); they cost charges only in Evidence Crush.
3. A 45-line Canvas2D fallback is kept (blocklisted WebGL on Chromebooks is a QA-failure risk).
4. Prettier is added (the LOC budgets assume deterministic formatting).
5. ESLint is pinned to 9 although 10 is current, per the directive.

### 6.6 Decisions for the user
1. Working title (recommended: *BUSTED! Midnight Mysteries*).
2. Image generator and budget (needs ≥ 2K 16:9 output plus faithful reference editing).
3. Approve the Manor art at the Phase 1 stop-ship review before the other three cases are generated.
