# BUSTED! Hidden Clue Detective — Master One-Shot Build & CrazyGames Launch Plan

> **Co-Authored Architecture:** Gemini 4 Neon + Claude Opus 5.5 (Max) + Claude Fable 5.2 (Max)  
> **Project Workspace:** `C:\Users\omar0\.t3\projects\item-finder-game`  
> **Companion Docs:** [CREATIVE_BIBLE.md](file:///C:/Users/omar0/.t3/projects/item-finder-game/docs/CREATIVE_BIBLE.md) · [CASES.md](file:///C:/Users/omar0/.t3/projects/item-finder-game/docs/CASES.md)

---

## 0. Executive Summary & Verified CrazyGames Facts

### 0.1 Direct Answers to Your Questions
1. **Can you publish multiple games on CrazyGames and earn ad revenue from all of them?**
   - **Yes.** You can publish multiple unique, high-quality games under one CrazyGames Developer Account (avoid reskins/asset flips). Each game independently passes QA and runs a **Basic Launch** (7–21 days, >= 500 plays, ads disabled) before graduating to **Full Launch** (SDK v3 mandatory, ad revenue enabled).
   - **Payouts:** CrazyGames pays monthly via **Tipalti** (Wire, ACH, eCheck, PayPal) once your **total unpaid account earnings reach €100** (NET-60 terms, practically aimed at the 10th of the next month). CrazyGames is **non-exclusive**, so you can also ship on itch.io or pitch Poki separately.
2. **How do we make the 2.5D "generate image -> apply to game" technique look insane WITHOUT broken hitboxes?**
   - **Hybrid Layered 2.5D Diorama Pipeline:** Never bake clues or characters into the AI background plate. Generate a clean **3200×1800 cutaway 2.5D diorama plate**, derive an offline **depth map** for real WebGL2 per-pixel parallax tilt, cut **occluders** directly from the plate (so clues peek behind furniture!), and composite extracted **matched-style 2.5D clue/suspect/gag sprites** at exact deterministic coordinates with runtime lighting harmonization, contact shadows, and exact **alpha-channel hit masks** driven by a single shared `projection.ts` module.
3. **How do we do the surprised-face + wacky scenarios video while following CrazyGames TOS?**
   - **Split into 2 purpose-built tracks** (critical — mixing them fails CrazyGames QA!):
     - **Track 1 — CrazyGames Hover Preview (`16:9` 1920×1080 + `2:3` 1080×1620):** **18.0 s**, **SILENT (zero audio streams)**, **frame 0 = pixel-exact static cover**, **NO text overlays, NO facecam, NO default OS cursor**, 100% honest live gameplay captured automatically via Playwright + `ffmpeg`.
     - **Track 2 — Viral Social Promo (TikTok / YouTube Shorts / Reels / Trailer, `9:16` 1080×1920):** **18 s** WITH synced game audio, captions, and a **surprised reaction face** reacting to 100% real, playable wacky scenarios in Case 5 (corgi licking frosted guard, underwater string quartet, swan courting a hat, UV crouching outline!). Uses an automated `ffmpeg` compositor (`npm run promo:compose`) that supports either a **real 5-second phone/webcam reaction clip** (recommended & honest!) OR **Pip/Biscuit cartoon shocked stickers** (avoid publishing realistic AI-faked human faces as "real reactions").
4. **How do we guarantee VERY GOOD sound — and what external tools should we consider?**
   - **Slot-Based Dual-Tier Audio Architecture:** Every sound is a named slot in `manifest.generated.json`.
   - **Tier B (Ships Day-1 in One Shot, $0, Zero External Accounts):** Pure Node.js 48 kHz 64-bit float physical/modal DSP synthesis (Karplus–Strong upright bass, vibraphone, muted wah-trumpet, layered transient+body+tail foley, synthetic room IR reverb) mastered via local **`ffmpeg 9.1`** to crisp MP3s with gapless pre-roll/post-roll loops + runtime Web Audio API adaptive stem mixer & gibberish voice synth.
   - **Tier A (Recommended Upgrade for Studio-Grade Polish — 1-Command Hot Swap):** Drop in commercial-safe real/AI foley via `npm run audio:import` or `npm run audio:eleven`:
     - **ElevenLabs Sound Effects** (*Starter ~$5–6/mo* grants commercial license for SFX generated while subscribed — ideal for bespoke comic pops, sneezes, lens clicks, UV hum, stamp thunks; 1 month covers the whole game!).
     - **Sonniss GDC Free Audio Bundles** (*$0, royalty-free commercial, no attribution*) — Hollywood foley (paper, glass, whooshes, snare rolls, crowd gasps).
     - **Kenney Audio Packs** (*$0, CC0*) — ultra-crisp UI clicks & pops.
     - **Freesound.org** (*$0, filter strictly to CC0* — never CC BY-NC).
     - **Music Caution:** Avoid **Udio** (downloads locked down during UMG transition); treat **Suno Pro/Premier** cautiously (download caps + ongoing label litigation; prefer original adaptive stems or CC-BY/licensed human jazz if replacing Tier B music).

### 0.2 Verified 2026 CrazyGames Technical & Policy Guardrails
| Requirement | Verified Rule | How Our Architecture Enforces It |
|---|---|---|
| **Initial Download** | `<= 50 MB` required; **`<= 20 MB` for mobile homepage**. Measured from load start until **first `gameplayStart`**. | Target **`~7.2 MB`** (hard gate `18 MB`). Only Case 1 + shared UI/FX/core SFX load before `gameplayStart`; music stems, ambience & Case 2+ prefetch ONLY after `gameplayStart`. |
| **Total Build** | `<= 250 MB`, `<= 1,500` files, relative paths only. | Target **`~26–32 MB`** across all 6 cases + Daily Chaos (hard gate `40 MB`), Vite `base: './'`, automated file & URL scanner. |
| **Rewarded Ads** | **Never place rewarded buttons on an active gameplay screen.** Must offer a non-ad alternative. Fail closed on `adError`. Never chain ads. | Rewarded offers live ONLY on **Pause / Case File overlay**, **Gadget Locker overlay**, **Results**, and **Case Failed** screens (`gameplayStop` active). Every offer has a Detective Points (DP) alternative. |
| **Midgame Ads** | Max 1 per 3 min (SDK enforced), only at natural breaks, never on menu/shop/retry, never before reasonable gameplay. | Triggers ONLY on **Results -> Next Case**, never before Case 2 is completed, gated `>= 180 s` session & `>= 180 s` since last ad, skipped if Overtime was used. |
| **Basic Launch** | 7–21 days (`>= 500` plays), ads disabled, no revenue share yet. | Dedicated **`crazygames-basic`** Vite mode (`VITE_ADS=off`) hides all ad buttons cleanly. |
| **Cloud Save** | Rely on `CrazyGames.SDK.data` (1 MB limit); must enable **"Progress Save"** on submission form. | Single source of truth on CrazyGames (`SDK.data`), one-time legacy `localStorage` migration, derived exploit-proof DP balance merge. |
| **UI & Browser** | No custom fullscreen button; avoid `Esc`/`Ctrl+W`; English required; Safari + 4 GB Chromebook 60fps. | No fullscreen button in CG builds; `P` pauses; WebGL2 + automatic Canvas2D fallback + WebKit Playwright smoke test. |
| **Hover Videos** | 15–20 s, `<= 50 MB`, **16:9 AND 2:3 at 1080p**, **zero audio**, **frame 0 = static cover**, no text/cursor/black frames. | Automated Playwright + `ffmpeg` capture + `store:verify` (`ffprobe`, SSIM >= 0.98 frame-0 match, luma floor). |

### 0.3 Local Machine Environment Verified
- **Node:** `v24.19.0` · **npm:** `11.17.0` · **Git:** installed · **Python:** not on PATH (all tooling written in pure Node.js!).
- **ffmpeg 9.1 (Full Gyan build):** Installed at `C:\Users\omar0\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin\` (has `libx264`, `libmp3lame`, `libopus`, `libwebp`, `loudnorm`, `afir`, `alimiter`, `acompressor`). Resolved automatically by `scripts/lib/ffmpeg.mjs`.
- **Playwright:** Chromium & WebKit binaries already cached locally.
- **Proven Sibling Reference:** `C:\Users\omar0\games\plinko-forge` (`vite.config.ts` portal script injection, `extract-v3-sprites.mjs` flood-fill, `tools/rig/slice.mjs` MaxRects packer).

---

## 1. 2.5D Image-First Rendering & Composition Engine

### 1.1 Tech Stack (Zero-Bloat, Fast Boot)
- **Language & Build:** TypeScript `^5.7` (local devDependency — always `npx tsc`) + Vite `^6.2` + custom **WebGL2 Diorama Renderer** (~1,500 LOC) + **Canvas2D Fallback** + **DOM/CSS UI**.
- **Runtime Dependencies:** ONLY `@fontsource/bangers`, `@fontsource/fredoka`, `@fontsource/special-elite`. Zero Pixi/Phaser/Three bloat — game JS bundle stays `< 250 KB`.
- **Dev Dependencies:** `sharp`, `@playwright/test`, `vitest`, `pixelmatch`, `pngjs`, `fflate`, optional `@huggingface/transformers` (depth maps) & `tesseract.js` (cover OCR gate).

### 1.2 Single Source of Truth: `src/engine/projection.ts`
World coordinates are integer pixels on the **3200×1800** master plate. Both the WebGL2/Canvas2D renderer AND hit-testing, QA overlays, and Playwright video capture call the exact same projection math (`toScreen`, `toWorld`, `toScreenLayer`, `instanceTransform`), guaranteeing **zero visual-to-hitbox drift** across every zoom level, viewport aspect ratio, and parallax tilt.

- **Camera Feel:**
  - Landscape `minZoom`: fits full diorama inside viewport minus HUD.
  - Portrait `minZoom`: fits diorama height between 56 px top HUD and ~150 px bottom clue tray; player pans smoothly horizontally (~2 screens wide).
  - `maxZoom = min(minZoom * 4, 2.0)`. Smooth inertia (`τ = 0.25 s`), rubber-band bounds, zoom-to-cursor, double-tap zoom (`1.8×`), simultaneous pinch+pan.
  - Fixed **120 Hz simulation substeps** with interpolated rendering so motion is identical on 60 Hz Chromebooks and 144 Hz monitors.

### 1.3 12-Pass 2.5D Diorama Frame Graph (`<= 40` draw calls/frame)
0. **Backdrop:** Atmospheric desk/gradient (`p = 0.6`).
1. **L0 Master Plate (`plate.webp` + `depth.webp`):** Per-pixel depth parallax displacement (`±10 px` desktop / `±7 px` mobile), breathing exposure, up to 8 dynamic light pools (flickering candles, neon buzz, disco glint), subtle depth fog.
2. **L2a Back Actors:** Bystanders behind furniture (`premultiplied`).
3. **L2 Interactive Items:** Grounded contact shadows + clues, red herrings, and gag props sorted by foot `y`, harmonized in real time to local slot luminance, color cast, and sharpness (`vLod` mip bias).
4. **L1a Plate-Cut Occluders:** Feathered (`1.5 px`) furniture/counter cutouts sliced from the base plate, interleaved by `z` so clues peek naturally out from behind tables, curtains, and railings.
5. **L2b Front Actors:** Foreground bystanders with procedural micro-animations (squash-bob, sway, procedural eyelid blink, spring wobble on tap).
6. **L3 World FX:** Additive light shafts, 60–120 dust motes masked inside light shafts, curl-noise steam/bubbles.
7. **L1b Foreground Frame:** Soft curtains/ferns/lamps (`p = 1.25–1.6`) that fade out cleanly as you zoom in (`1.3×` to `1.8× minZoom`).
8. **L3 UV Blacklight Pass (Disco Truth Lamp):** Half-res framebuffer rendering violet Sobel-edge plate + glowing `#B6FF3B` / `#5CFFF0` UV decals & UV-only clues, composited through a soft hand-held flashlight beam mask.
9. **L3 Optical Loupe Pass (Nosy Lens):** Re-renders the scene at `2.0×–3.0×` zoom into a circular lens framebuffer with subtle barrel distortion, RGB chromatic rim split, and brass-and-red glass bezel.
10. **Post Pass:** Vignette, subtle film grain, camera flash / sepia polaroid freeze frame, iris wipe.
11. **DOM Layer:** Crisp vector HUD, Case Board drawer, re-projected speech bubbles, WAAPI polaroid fly-to-board animation, and draggable `BUSTED!` rubber stamp.

### 1.4 Quality Tiers & Chromebook 60fps Safeguards
- **HIGH:** WebGL2 (`MAX_TEXTURE_SIZE >= 4096`), depth parallax, post FX, 120 particles, render scale `<= min(DPR, 2)`.
- **MED:** `deviceMemory <= 4` or sustained frame time `> 18 ms`; plate decoded at `2400 px`, 70 particles, render scale `<= 1.5`.
- **LOW:** No WebGL2 / software renderer / context loss fallback -> **Canvas2D renderer**, plate at `1600 px`, depth amp `0`, 40 particles.
- **Dynamic Resolution Scaling** (`-0.25` scale if 2 s avg > 18 ms) + **strip-based `texSubImage2D` upload** during intro glide so there is zero frame-drop stutter.

### 1.5 Hit-Testing & Tap Fairness
- **Two-Stage Hit Test (`src/scene/hitTest.ts`):**
  1. **Exact Alpha-Mask Pass (Z-descending):** Checks inverse `instanceTransform` against 1-bit half-res alpha mask + verifies not occluded by a higher-Z occluder. UV clues require beam mask `> 0.5`; micro clues require Nosy Lens or `>= 20 CSS px` screen size.
  2. **Forgiving Proximity Snap (Clues & Wild Gags ONLY — never decoys!):** `22 CSS px` mouse / `26 CSS px` touch (`×1.25` with Steady Hands T1). Near-misses on a clue NEVER trigger a decoy or misclick.
- **Build-Time Spacing Gate:** Minimum polygon gap between any two snap targets `>= 140 world px` (guaranteeing a clean `44 CSS px` tap disk at mobile portrait `minZoom`).
- **Anti-Frustration Input Rules:** Tap `< 300 ms` & `< 10/14 px` drag; 250 ms post-pan tap ignore; max 1 misclick per 350 ms; 2 s grace after camera gestures.

### 1.6 Deterministic Image-First Art Pipeline (`scripts/art/*`)
1. **Generate & Ingest (`art:ingest`):** Generate via `image-generator` subagent (style-locked batch first: Case 1 Yacht plate + Pip/Biscuit + Case 1 item sheet!) -> copy into `art-src/raw/` with SHA-256 ledger.
2. **Plate Normalize (`art:plate`):** Resize cleanly to `3200×1800` (lanczos3 + subtle unsharp).
3. **Depth Map (`art:depth`):** Generate `800×450` depth map via `@huggingface/transformers` (`depth-anything-v2-small`, with automatic fallback to gradient + authored `depthHints` polygons if offline/blocked), 4 px near-dilation + median smooth.
4. **Coordinate Grid (`art:grid`):** Output 1600×900 grid overlay (50 px lines) + 4 quadrant 1:1 crops for visual slot & occluder coordinate picking.
5. **Chroma Extraction (`art:contact` + `art:extract`):** Lab-space adaptive background border model -> 3×3 median mask filter -> exterior 4-connected flood fill -> **color decontamination** (`fg = (c - (1-α)bg) / α`, zero magenta/green halos!) -> interior highlight preservation.
6. **Occluders & Baking (`art:occluders`, `art:bake-scene`, `art:derive`):** Cut feathered occluders from plate; sample per-slot depth/luminance/RGB/sharpness; generate contact shadows, 128 px icons, silhouettes, 1-bit hit masks, and Douglas–Peucker polygons.
7. **Visual Review & Packing (`art:preview`, `art:pack`, `art:encode`, `art:verify`):** Composite preview + clue close-up contact sheets -> review against "no pasted look" rubric -> MaxRects atlas pack (`<= 2048²`, 4 px extrude) -> WebP binary-search encode (`SSIM >= 0.97`, per-case `<= 4.0 MB`).

---

## 2. Complete Gameplay Loop, Skills, Difficulties & Retention

### 2.1 Second-0 Onboarding (Instant Play — Case 1: *The Purr-loined Collar*)
- **0–3 s:** Inline HTML Case File loader (zero heavy JS before loader paints). No "Click to Start" gate blocking first frame.
- **Ready:** `loadingStop()` -> 1.6 s 3D perspective tilt glide onto the *S.S. Meowjesty* Cat Yacht (any tap skips) -> **`gameplayStart()`**.
- **Diegetic 3-Beat Tutorial (Zero Blocking Modals!):**
  - **Beat 1 (Tap):** *Unhooked Collar Clasp* pulses at center cushion -> tap -> first tap unlocks Web Audio & fades in Sneaky Funk -> Pip's `?` curl snaps to `!` -> polaroid flies to Case Board!
  - **Beat 2 (Pan/Zoom):** Edge arrow + Biscuit sniffing points right to *Selfie Stick with Grabber Claw* ("Drag to look around / Pinch to zoom").
  - **Beat 3 (Nosy Lens + Disco Truth Lamp):** Loupe button pulses over *Salon Polaroid* ("Hold to magnify"), then UV lamp pulses near *Neon Handprint* ("Flip on UV light!").
- **Target Case 1 Duration:** 2.5–4 min -> players experience a full solve, funny BUSTED! reveal, 3-star reward, **Biscuit, Fetch!** unlock, and first skill upgrade within 4 minutes!

### 2.2 Full Case State Machine
```text
BOOT -> INTRO (gameplayStart) -> INVESTIGATE <-> CASE_BOARD (drawer; still gameplay)
INVESTIGATE -> PAUSE / GADGET_LOCKER (gameplayStop; rewarded offers live here!) -> INVESTIGATE (gameplayStart)
INVESTIGATE -> [>= 6 clues (or all required)] -> DEDUCE (interrogate + accuse with draggable BUSTED! stamp)
  -> COLLAR (tap culprit trying to sneak away in crowd!) -> REVEAL (gameplayStop -> funny ending + stamp!)
DEDUCE wrong -> WRONG_ACCUSATION_GAG (hilarious fail animation) -> DEDUCE retry (or Mastermind CASE_FAILED)
REVEAL -> RESULTS (★1-3, DP tally, ▶ 2x DP offer) -> NEXT_CASE (midgame gate >= Case 2) -> INTRO(next)
HQ / SKILLS / DAILY / GAG_GALLERY / SETTINGS -> menus (gameplayStop)
```

### 2.3 Detective Skill Tree (8 Skills × 3 Tiers — Non-Pay-to-Win)
*(Ads NEVER purchase permanent upgrades — only DP earned through gameplay upgrades skills!)*

| Skill (Key) | Unlock | Tier 1 | Tier 2 | Tier 3 |
|---|---|---|---|---|
| **Nosy Lens** (`Space` / RMB / Long-press) | Case 1 (Free) | 2.0× zoom, Ø150 px, reveals `loupe` clues (0 DP) | 2.5×, Ø180 px, **Detail Glint** on clues in lens (300 DP) | 3.0×, Ø220 px, **Focus Pull** outlines clue after 0.8 s (800 DP) |
| **Disco Truth Lamp** (`U`) | Case 1 (Free) | Always-usable UV beam cone, 28° (0 DP) | 34° beam + faster toggle + brighter trails (350 DP) | 40° beam + **Afterglow** pins UV clues permanently (850 DP) |
| **Biscuit, Fetch!** (`B`) | After Case 1 (Free) | 1 charge (+1 per Wild Gag), Biscuit points to clue region (0 DP) | + warm/cold sonar rings for 4 s (400 DP) | Tight 260 px spotlight region + 2 base charges (900 DP) |
| **Say Cheese, Sleaze!** (`F`) | After Case 3 (Free) | 6 s sepia freeze (stops timer & movers), 1 charge (0 DP) | 10 s freeze, 2 charges (450 DP) | 14 s + **Time Dividend** (+2 s per clue found while frozen) (1,000 DP) |
| **Herring Aid** (`R`) | After Case 4 (Free) | Exposes all 3 decoys with flapping fish stickers, 1 charge (0 DP) | 2 charges + shows decoy names (400 DP) | **Debunk:** tapping exposed decoys grants +5 DP & +2 s (900 DP) |
| **Curl Sense** (Passive) | Case 2 | Combo window 6 -> 8 s + curl hot/cold twitch (250 DP) | Combo cap `×2.0 -> ×2.5` + Hot Streak glint at 4× (600 DP) | **Cool Head:** first misclick doesn't break combo (1,100 DP) |
| **Steady Hands** (Passive) | Case 1 | Tap snap radius +25% (150 DP) | First misclick per case forgiven (350 DP) | Misclick time penalty -50%; Dizzy threshold 3 -> 5 (800 DP) |
| **Hunch** (`H`, Board) | Case 3 | Crosses out 1 wrong accusation/deduction choice (300 DP) | + illuminates clincher red string on board (600 DP) | 2 uses per case (1,000 DP) |

- **Economy Pacing:** ~450 DP per first Classic clear, ~600 DP per Daily Chaos. First upgrade (*Steady Hands* 150 DP) affordable right after Case 1! Total to max all 8 skills: ~11,500 DP (~25–30 runs).

### 2.4 Four Difficulty Modes
| Feature | Rookie (Story) | Classic Sleuth | Mastermind (Timed) | Daily Chaos |
|---|---|---|---|---|
| **Clue Display** | Icon + Name | Silhouette (hold for name after 30 s) | **Cryptic Riddles Only** | Silhouette + Chaos Modifier |
| **Clues / Decoys** | 6 req + 4 bonus / 3 decoys | 8 req + 2 bonus / 3 decoys | All 10 req / 3 decoys + lookalikes | 8 req + 1 bonus / 3 decoys |
| **Deduction** | Accuse Who | Who + How + Interrogate | Who + How + Why + Cite 2 Clues | Who + How |
| **Collar Crowd** | Pulsing cue on culprit | Wanted silhouette + 2 traits | 2 lookalike decoys (use Nosy Lens!) | Wanted silhouette |
| **Misclick** | Funny quip only | -10 score, combo reset, 2 s Dizzy | -5 s timer, combo reset, 3 s Dizzy | -5 s timer, combo reset |
| **Timer** | None | Par time (for 3★) | Hard limit (3:30–5:00) | Hard 5:00 |
| **Wrong Accusation** | Funny fail + retry (cap 2★) | Funny fail -50 + retry (cap 2★) | **Case Failed** (-> ▶ +30 s / 100 DP / Retry) | 1 scored retry (▶ / 100 DP) |
| **DP Multiplier** | `×1.0` | `×1.25` | `×1.75` (+`×1.5` early accuse bonus!) | `×2.0` (+10%/streak day up to +50%) |

### 2.5 Daily Chaos Mode & Retention Levers
- **Seeded Daily Generator (`fnv1a32("busted-daily-v1:" + utcDate)`):** Picks a scene from Cases 1–6, runs a deterministic constrained slot assigner (`>= 140 px` spacing, valid surface/UV/loupe tags), and applies one of **6 Chaos Modifiers** (never repeating yesterday's): *Lights Out* (flashlight beam), *Mirror Mix* (horizontal flip), *Butterfingers* (cat steals & re-hides every 3rd clue), *Disco Fever* (sweeping color lights), *Earthquake* (micro-shake, respects reduced motion), *Pigeon Patrol* (Gus photobombs + bonus feathers!).
- **Progression & Retention:** 6 Story Cases (Case 1–3 linear, Case 4 at 6★, Case 5 at 9★, Case 6 Finale at 12★) + **Spot Gus Meta-Hunt** (5 Golden Feathers unlock *"I Knew It Was The Pigeon"* badge) + **18 Wild Gag Trophies** + **6 Detective Ranks** (Rookie -> Gumshoe -> Sleuth -> Inspector -> Chief Inspector -> Mastermind) + *"Fresh Eyes"* `×1.5` DP on first case each day!

---

## 3. CrazyGames SDK v3, Ad Revenue & Size Budget

### 3.1 Ad Placement Matrix (100% QA-Safe)
| Placement | Screen | Gates & Caps | Non-Ad Alternative | On `adError` / Adblock |
|---|---|---|---|---|
| **Midgame** | Results -> **Next Case** ONLY | Tutorial done; `>= 2` cases cleared; session `>= 180 s`; `>= 180 s` since last ad; skipped if Overtime watched | — | Continue immediately |
| **▶ 2× Case Points** | Results screen | Once per case clear | Pure bonus | Hide button, no reward |
| **▶ +30 s Overtime** | Mastermind Fail screen | Once per attempt | Retry or 100 DP | Hide button |
| **▶ Reveal 1 Clue** | Pause / Case File overlay (`gameplayStop`) | Once per case (caps at 2★) | 60 DP | Hide button |
| **▶ Refill Gadgets** | Gadget Locker overlay (`gameplayStop`) | Once per case | 60 DP or tap Wild Gags! | Hide button |
| **▶ Daily 2nd Try** | Daily Fail screen | Once per UTC day | 100 DP | Hide button |

*Adblock / Basic Launch behavior:* When `VITE_ADS=off` (Basic Launch) or `hasAdblock()` is true, all `▶` buttons hide cleanly with a single unobtrusive inline note (*"Video bonuses unavailable"*) — zero dead buttons, zero popups.

### 3.2 Target KPIs & Size Budget
- **CrazyGames KPI Targets:** Playtime `>= 15 min` (benchmark 10+ min) · D1 Retention `>= 15–20%` (benchmark 10–15%) · 1-min Conversion `>= 85%` (benchmark 80%+) · CTR Top 20% in category (2 Cover Sets ready for CrazyGames A/B testing!).
- **Strict Byte Budget:**
  - **Initial Download (before first `gameplayStart`):** Case 1 plate (`1.4 MB`) + depth/UV (`0.1 MB`) + Case 1 atlases (`2.5 MB`) + shared crowd/UI/FX (`2.0 MB`) + code/fonts (`0.6 MB`) + core SFX (`0.6 MB`) = **`~7.2 MB`** (hard gate `18 MB`, mobile homepage eligible!).
  - **Total Build (All 6 Cases + Audio):** 6 cases × `<= 4.0 MB` (`24 MB` max, `~18 MB` typical) + shared (`2.6 MB`) + adaptive music stems & 6 ambiences (`~5.2 MB`) = **`~26–32 MB`** (hard gate `40 MB`, `<= 250` files!).

---

## 4. Studio-Grade Audio Plan & External Tools

### 4.1 External Audio Tool Matrix (Commercial Ad-Revenue Safe)
| Tool | Best Use | Cost | CrazyGames Commercial Rights | Verdict |
|---|---|---|---|---|
| **ElevenLabs Sound Effects** (Web UI or `POST /v1/sound-generation`) | Bespoke comic pops, rubber stamp THUNK, lens squeak, Biscuit bark, UV hum, gag foley | **Starter ~$5–6/mo** (1 month covers entire game!) | Commercial rights included for SFX generated while subscribed (cannot resell standalone pack). Free tier is non-commercial. | **✅ Top Pick for Tier A SFX** |
| **Sonniss GDC Audio Bundles** | Hollywood foley (paper, cork, glass, snare rolls, crowd gasps, whooshes) | **Free** | Perpetual royalty-free commercial license, zero attribution required. | **✅ Top Pick for Foley** |
| **Kenney Audio Packs** | Ultra-clean UI clicks, ticks, pops | **Free** | **CC0** (Public Domain). | **✅ Top Pick for UI** |
| **Freesound.org** | Specific ambience textures (waves, thunder, diner hum, fountain) | **Free** | **Strictly filter to CC0** (or CC-BY with credit; **NEVER CC BY-NC** — our `audio:qa` script auto-rejects NC licenses!). | **✅ Great for Ambience** |
| **Audacity + Local `ffmpeg 9.1`** | Trimming, loudness normalization, IR convolution reverb, MP3 encoding | **Free** | 100% yours. | **✅ Core Mastering Chain** |
| **Suno Pro / Premier** | Non-adaptive title track (optional) | Paid sub | Commercial rights only for paid downloads; 2026 download limits + active label lawsuits. | **⚠️ Optional / Caution** |
| **Udio** | — | — | Download restrictions after UMG transition. | **❌ Skip** |

### 4.2 Day-1 Built-In Audio Engine (Tier B -> 1-Command Tier A Swap)
- **Tier B Synthesizer (`scripts/audio/*`, pure Node.js 48 kHz 64-bit float + `ffmpeg 9.1`):**
  - Renders **34 distinct SFX slots** (3-layer transient+body+tail recipes, 3 detuned variants per slot, physical/modal models — ZERO harsh square-wave beeps!), **5 adaptive music stems** (104 BPM C-minor *Sneaky Funk* with walking Karplus–Strong upright bass, brushed snare, vibraphone, muted wah-trumpet, bongos + tension stem + 8-bar victory strut + 1.8 s **BUSTED!** brass stinger), and **6 biome ambience loops**.
  - Gapless MP3 looping via 1-bar musical pre-roll/post-roll + sample-accurate Web Audio `loopStart`/`loopEnd`.
  - Mastered via `ffmpeg 9.1` (`loudnorm -16 LUFS` music, `-3 dBFS / <= -1.0 dBTP` SFX, room IR `afir` convolution).
- **1-Command Tier A Upgrade:** Whenever you drop in ElevenLabs / Sonniss / CC0 WAVs, run `npm run audio:import -- --src <folder>` (or `npm run audio:eleven` with an `ELEVENLABS_API_KEY` in `.env.local`). It automatically trims, normalizes, masters, updates `manifest.generated.json`, regenerates `docs/CREDITS.md`, and verifies every gate (`audio:qa`).
- **Runtime Mixer (`src/audio/*`):** Sample-accurate synced adaptive stems, `2.2 kHz` low-pass filter when holding Nosy Lens ("under glass"), flanger shimmer under UV, `playbackRate` tape-stop on Say Cheese Freeze Flash, screen-X stereo panning, `-6 dB` music ducking, and zero-file formant gibberish voices per suspect!

---

## 5. Automated Store Assets, Cover Art & Video Pipeline

1. **Static Cover Art (`npm run store:covers`):** Deterministic `sharp` compositor combining clean AI key art + crisp SVG vector `BUSTED!` rubber-stamp logo (zero AI-garbled text!) into `1920×1080`, `800×1200`, and `800×800` (plus a **Set B** variant for CrazyGames CTR A/B testing). Verified by `store:verify` (exact dimensions, border check, top-left safe-zone check, `tesseract.js` OCR verifying zero forbidden words like *"Play"* or *"New"*).
2. **Track 1 — CrazyGames Silent Hover Previews (`npm run capture:hover`):**
   - Deterministic `?capture=1` director script pipes frame-stepped 60fps PNGs from Playwright directly into `ffmpeg 9.1` (`-an` zero audio, `yuv420p`, `+faststart`, frame 0 = pixel-exact static cover).
   - Outputs BOTH **`hover-16x9.mp4` (`1920×1080`)** and **`hover-2x3.mp4` (`1080×1620`)**, 18.0 s, `<= 45 MB`.
   - Verified automatically via `ffprobe` (duration `15–20 s`, `audio_streams === 0`, SSIM >= 0.98 on frame 0, zero black frames).
3. **Track 2 — Viral Surprised-Face Promo (`npm run capture:promo` + `npm run promo:compose`):**
   - Captures Case 5 (*Royal Wedding Cake Kaboom*) at `1080×1920` (9:16) + renders synced game audio offline via `OfflineAudioContext` (`-14 LUFS`).
   - Run `npm run promo:compose -- --face your-reaction.mp4 --peak 11.8 --layout split` (or `pip`) to snap your real 5-second shocked face reaction onto the exact UV crouching-outline reveal beat — OR pass `--mascot` to composite animated shocked Pip/Biscuit cartoon reaction overlays!

---

## 6. Exact Project Tree & One-Shot Execution Phases

### 6.1 Directory Tree
```text
item-finder-game/
├─ index.html · vite.config.ts (standalone | crazygames | crazygames-basic) · tsconfig.json
├─ package.json · playwright.config.ts · vitest.config.ts · .env.{standalone,crazygames,crazygames-basic}
├─ docs/       GAME_PLAN.md · CREATIVE_BIBLE.md · CASES.md · SUBMISSION_KIT.md · CREDITS.md
├─ art-src/    prompts/*.md · raw/ · manifests/*.json · ledger.json · review.json
├─ content/    scenes/c01..c06.scene.json · cases/c01..c06.case.json · skills.json · difficulties.json · strings/en.json
├─ public/     cases/c01..c06/{plate,depth,items,actors,board,fg,uv}.webp + atlas.json
│              shared/{crowd,ui,fx}.webp · audio/{sfx,music,amb}/*.mp3
├─ src/
│  ├─ main.ts · boot/{loader,assetRegistry,prefetch,quality}.ts
│  ├─ platform/{sdk,ads,save}.ts
│  ├─ engine/{loop,projection,camera,input,tween,rng,events}.ts
│  ├─ engine/render/{renderer.ts, gl/{context,textures,batch,passes/*,shaders/*.glsl}, c2d/*}
│  ├─ scene/{runtime,hitTest,placement,occluders,particles,lights}.ts · entities/{clue,decoy,gag,bystander}.ts
│  ├─ game/{state,caseFlow,scoring,stars,combo,misclick,timer,deduction,collar,daily,progression,tutorial}.ts · skills/*.ts
│  ├─ ui/{hud,tray,caseBoard,deduction,results,hq,skillTree,pause,gadgetLocker,toasts,bubbles,flyToBoard,uiAnim}.ts · styles/*.css
│  ├─ audio/{engine,mixer,music,sfx,voices,ir,manifest.generated.json}.ts
│  ├─ content/{types,load,validate}.ts · qa/qaApi.ts (tree-shaken in prod via VITE_QA)
├─ scripts/
│  ├─ lib/{ffmpeg,img,color,mask,log}.mjs · env-check.mjs · size-report.mjs · package.mjs
│  ├─ art/{ingest,plate,depth,grid,contact,extract,derive,occluders,bake-scene,preview,pack,encode,verify-art,graybox}.mjs
│  ├─ audio/{synth/*,render-sfx,render-music,master,import-pack,eleven-sfx,audio-qa}.mjs
│  ├─ content/validate-content.mjs · capture/{capture,promo,compose,mix-audio,covers,verify-store-assets}.mjs
├─ tests/      unit/*.test.ts · e2e/{boot,render-hit,coords,visibility,flow,sdk-compliance,budgets,perf,audio,webkit}.spec.ts
├─ store-assets/ · releases/
```

### 6.2 Phased One-Shot Execution Schedule & Hard Exit Gates

```text
Phase 0 (Scaffold + Graybox)
  ├── Phase 1 (Art Generation -> Style Lock -> 6 Cases Extraction -> Occluders -> Pack)
  ├── Phase 2 (2.5D WebGL2/C2D Renderer & Camera on Graybox) -> Phase 3 (Game Loop, 8 Skills, 4 Modes, Daily, Board UI)
  └── Phase 4 (Tier-B Studio DSP Audio + Mastering + Runtime Mixer)
         └── Phase 3b (Real 6-Case Content Integration & Visual Coordinate Review)
                └── Phase 5 (CrazyGames SDK v3, Ad Gates, Prefetch, Accessibility & Polish)
                       └── Phase 6 (Full Playwright Matrix, Hover Videos, Covers, Promo & Zips)
```

| Phase | Deliverables | Automated Exit Gate |
|---|---|---|
| **0 · Scaffold** | Vite+TS (`^5.7`), portal build modes (`standalone`, `crazygames`, `crazygames-basic`), `ffmpeg 9.1` resolver, graybox golden scene, Vitest & Playwright configs. | `gate:0`: `npx tsc --noEmit` green; all 3 modes build; `boot.spec` renders canvas with 0 errors. |
| **1 · 2.5D Art** | **Style-lock batch first** (Case 1 Cat Yacht plate + Pip/Biscuit + Case 1 props) -> remaining 5 cases + shared crowd + covers (`~40` gen jobs) -> Lab chroma extraction -> depth maps -> grid coordinate picking -> occluders -> visual preview signoff -> MaxRects WebP pack. | `gate:1`: `art:verify --strict` passes (`3200×1800` plates, `<= 4.0 MB`/case, SSIM `>= 0.97`, zero magenta/green fringe, `>= 30` slots & `>= 6` occluders/scene). |
| **2 · 2.5D Engine** | `projection.ts`, pan/pinch camera, 120 Hz fixed loop, WebGL2 depth/loupe/UV/light/particle passes + Canvas2D fallback + dynamic resolution + context-loss recovery. | `gate:2`: Projection round-trip `< 0.01 px`; `render-hit.spec` pixelmatch IoU `>= 0.85` on WebGL2 & C2D; Chromebook 60fps (`p95 <= 16.7 ms`). |
| **3 · Core Game** | All 6 case JSONs + `content:validate` (set-cover & spacing proof), Case Board, branching interrogations, draggable `BUSTED!` stamp, Collar crowd beat, 8 skills × 3 tiers, 4 difficulty modes, Daily Chaos, `Gus` arc, DP save merge, Case 1 3-beat tutorial. | `gate:3`: Unit tests green; `flow.spec` automated bot solves Cases 1–2 across all 4 modes; `coords.spec` verifies `44 CSS px` tap disk across all viewports (desktop, CG iframes, mobile portrait touch). |
| **4 · Audio** | Tier-B 48 kHz Node synth + `ffmpeg 9.1` mastering (34 SFX, adaptive 5-stem *Sneaky Funk*, 6 ambiences, stingers) + 1-command Tier A import/ElevenLabs scripts + Web Audio mixer & gibberish voices. | `gate:4`: `audio:qa` passes (`<= -1.0 dBTP`, `-16 LUFS`, seamless loops, zero NC licenses); `audio.spec` verifies unlock, mute, ad-mute, 0 404s. |
| **5 · SDK & Polish** | CrazyGames SDK v3 adapter, Basic Launch ad-off mode, strict ad placement gates, post-`gameplayStart` prefetching, reduced motion & color-assist modes, juice pass. | `gate:5`: `sdk-compliance.spec` passes (call order, zero `[data-rewarded]` during gameplay, fail-closed ads, no custom fullscreen/Esc); `budgets.spec` confirms initial `<= 8–18 MB`, total `<= 40 MB`. |
| **6 · Ship & Media** | Full E2E matrix (Chromium + WebKit Safari), QA hitbox overlay verification, 3 static covers (+ A/B Set B), 2 silent hover preview MP4s (`16:9` & `2:3`), Track 2 viral 9:16 promo + `promo:compose` script, `releases/busted-crazygames-basic.zip`, `releases/busted-crazygames-full.zip`, `releases/busted-itch.zip`, `docs/SUBMISSION_KIT.md`. | `gate:6`: All E2E + WebKit green; `store:verify` passes (`ffprobe` 0 audio streams, 15–20 s, frame-0 cover SSIM `>= 0.98`, OCR clean); zip root verified. |
