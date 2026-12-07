# BUSTED! Hidden Clue Detective — Creative Bible

> **"Everyone's acting weird. One of them did it."**
>
> Harmonized from Claude Fable 5.2 (Creative Direction, Cast, Cases, Storyboards, Sonic Identity) and Claude Opus 5.5 (2.5D Rendering Pipeline, 2026 CrazyGames Compliance & Verification Gates).

---

## 1. Title & Brand Identity

| Priority | Title | Rationale |
|---|---|---|
| **#1 (Selected)** | **BUSTED! Hidden Clue Detective** | Zero collisions on CrazyGames. The title IS the in-game win stamp, logo, and social trailer end-card. Six letters + `!` stay bold at 100 px thumbnail width while the subtitle packs high-intent discovery keywords (*hidden*, *clue*, *detective*). |
| Fallback A | **Tiny Crimes: Find the Culprit** | Sells the miniature-diorama aesthetic and lighthearted comedy tone. |
| Fallback B | **Clue Chaos: Whodunnit Hunt** | Emphasizes wacky background comedy and search gameplay. |

- **Tagline:** *"Everyone's acting weird. One of them did it."*
- **Content Rating:** Strict **PEGI-12** compliance. All crimes are absurd thefts, forgeries, sabotages, or pranks. Zero gore, zero blood, zero weapons pointed at people, zero alcohol (fizzy grape soda/milkshakes only), zero simulated gambling (Case 6 is a **Submarine Arcade** with prize tickets and claw machines), zero real brands/celebrities/copyrighted characters (and strictly NO red-and-white striped Waldo lookalikes).

---

## 2. Main Cast & Campaign Arc

### Detective Poppy "Pip" Peppercorn (Player Lead)
- **Visual Hook / Brand Mark:** A teal hair-curl shaped like a **`?`** that physically snaps into an **`!`** on every clue find. Reused across the logo, loading spinner, hint meter, and cover art.
- **Costume:** Oversized mustard-yellow trench coat (`#FFC533`, sleeves long until she points), huge round tomato-red glasses, coral scarf that billows dramatically indoors.
- **Personality:** Unshakeably confident, hilariously wrong about small details, dead-right about big deductions.
- **Signature Lines:** *"Well, well, WELL."* (clue found) · *"Nobody move. Especially you. You moved."* (case start) · *"I'd like to revise my previous accusation."* (wrong accusation).
- **Expressions to Generate (8):** `smug`, `gasp`, `squint-through-loupe`, `eureka-point`, `sheepish`, `side-eye`, `victory`, `horrified-delight`.

### Agent Biscuit (Sidekick)
- Melodramatic bloodhound wearing a matching mini mustard trench coat; ears drag on the floor; badge reads **"GOOD BOY (ACTING SERGEANT)"**.
- Faints theatrically on major discoveries and points toward evidence with one stiff leg. Powers the **Biscuit, Fetch!** skill.
- **Expressions to Generate (6):** `sniffing`, `fainted`, `howl`, `guilty-with-stolen-sandwich`, `proud`, `asleep`.

### Gus the Pigeon (6-Case Overarching Twist)
- The agency's tiny coffee-courier pigeon who drops the Case File onto the desk during every briefing. Carries a thimble-sized espresso cup and has one **golden tail feather**.
- **Bonus Meta-Hunt (Cases 1–5):** Hidden once in every diorama alongside a **Golden Feather** collectible and an anonymous *"A Friend"* tip card.
- **Case 6 Finale Twist:** Unlocked as the secret 4th suspect (`???`) in the Submarine Arcade. Gus nudged all five previous culprits to keep Pip distracted while he smuggled one million arcade tickets through a 12 cm vent to win the **World's Largest Plush Narwhal** for his nest. Finding Gus in all 5 earlier cases unlocks the **"I Knew It Was The Pigeon"** achievement.

---

## 3. 2.5D Art Direction & Prompt Style Lock

**One-line visual target:** A handcrafted toy-shop cutaway diorama photographed with a tilt-shift lens — chunky, matte clay/felt/balsa textures, razor-sharp midground, rich comedic clutter, and living micro-animations.

### Camera, Resolution & Readability Rules
1. **Master Plate:** **3200×1800** (16:9), elevated **35° three-quarter cutaway** dollhouse cross-section with a visible thick diorama floor slab along the bottom edge. Near-orthographic (verticals stay vertical). Fits cleanly inside WebGL2 `4096` texture limits on Chromebooks while compressing to `<= 1.4 MB` WebP at SSIM `>= 0.97`.
2. **NO clues or characters baked into the base plate.** Every clue, decoy, suspect, bystander, and Wild Gag actor is extracted from matched sprite sheets and composited at exact deterministic world coordinates so hitboxes NEVER drift.
3. **Depth & Parallax:** Offline depth map (`800×450`) drives per-pixel depth parallax in WebGL2, paired with plate-cut **occluders** (tucking items naturally behind furniture) and soft **foreground framing props** (curtains, ferns, lamps) that fade out on zoom.
4. **Lighting Lock:** Warm key light strictly from **upper-left at 45°**, cool rim light from the right, soft ambient fill. Sprites generate with **NO cast shadow**; the engine renders grounded contact shadows + runtime luminance/color-cast harmonization so nothing looks "pasted on."
5. **Palette Discipline:** Each case locks to a **2-color dominant palette + 1 accent**. Reserved colors NEVER used in base plates: **Mustard `#FFC533`** (Pip, UI, find rings) and **UV Lime `#B6FF3B` + UV Violet `#7A3BFF`** (blacklight layer only).
6. **Phone Readability:** Every interactive clue carries a subtle `2 px` dark plum outline (`#2A1B3D` @ 60% opacity), differs from its backing pixels by `>= 30%` luminance, stays `>= 35%` unoccluded (`>= 20%` if `tucked`), and guarantees a **`>= 44 CSS px` tap disk** at default zoom on 360px-wide phones (loupe micro-clues become tappable inside the lens or at zoom >= 20px on screen).

### Verbatim Image-Generator Prompt Suffixes

**Base Plate Suffix (append to every scene plate):**
```text
stylized handcrafted miniature diorama, 2.5D cutaway dollhouse view, front wall removed, camera elevated 35 degrees three-quarter near-orthographic angle, tilt-shift macro photography look with razor-sharp midground and subtle softness only at far edges, chunky toy-like proportions, rounded bevelled shapes, matte painted clay, felt and balsa wood textures, tiny visible brush strokes, warm key light from upper left at 45 degrees, cool rim light from the right, soft ambient occlusion, dense playful clutter with clear flat tabletop and floor surfaces in every region, saturated {PALETTE} colour scheme, thick diorama base slab visible at the bottom, no people, no animals, no text, no lettering, no numbers, no logos, no watermark, no UI, diorama fills 94 percent of 16:9 frame on flat #2B3A42 backdrop
```

**Prop / Character Sprite Sheet Suffix:**
```text
sprite sheet of {N} separate isolated objects arranged in a loose grid with wide gaps, none touching each other or the image edge, same handcrafted miniature clay-and-felt diorama style, chunky rounded shapes, viewed from 35 degrees above at three-quarter angle, warm key light from upper left, cool rim light from right, subtle dark plum outline, no cast shadow, no ground plane, flat solid {CHROMA} background, no gradient, no text, no labels
```
*(`{CHROMA}` = `#FF00FF` magenta by default, or `#00FF00` pure green for pink/purple/magenta-heavy sheets. Never white.)*

**UV Decals / Fluorescent Sheet Suffix:**
```text
isolated glowing fluorescent blacklight marks on pure black #000000 background, neon lime #B6FF3B and electric cyan #5CFFF0 emissive chalk and splatter style, chunky stylized shapes: {UV_MARKS}, no text, no watermark
```

**Global Negative Prompt Guardrails:**
`photorealistic humans, gore, blood, weapons pointed at people, gambling chips, slot machines, alcohol bottles, real brands, real celebrities, existing cartoon characters, red-and-white striped shirt with round glasses and bobble hat, readable text, extra fingers, heavy blur across midground`

---

## 4. Detective Skills — Theme, Comedy & Visual Polish

Core investigation tools (**Nosy Lens** & **Disco Truth Lamp**) are available from Case 1 and upgradeable with Detective Points (DP). Charged gadgets unlock across Cases 1–4; **tapping new Wild Gags refills +1 gadget charge**, rewarding players for exploring the comedy in every scene!

| # | Skill Name | Mechanic Role | Visual & Diegetic Animation | Signature Quips |
|---|---|---|---|---|
| 1 | **Nosy Lens** | Hold Magnifier (T1–T3) | Brass loupe with tomato-red rim matching Pip's glasses; optical barrel bulge + RGB rim split; dust motes in lens. Idle 5s = tiny fly lands on glass and cleans its face. | *"Enhance. ENHANCE. Too enhanced."* / *"Ooh, tiny evidence. My favourite size."* |
| 2 | **Disco Truth Lamp** | UV Blacklight Cone (T1–T3) | Flashlight with mini mirror-ball head. Scene drops to violet; lime/cyan fluorescence glows + bystanders' teeth & socks glow + 1 secret UV pigeon doodle per scene! | *"Lights off. Secrets on."* / *"Glowing AND guilty. Bold choice."* |
| 3 | **Biscuit, Fetch!** | K-9 Clue Ping (T1–T3) | Biscuit sprints across diorama, ears flapping like a cape, skids, barks 3×, faints with one stiff leg pointing at the nearest clue (20% chance holding a stolen sandwich). | *"He smells guilt. And ham. Mostly ham."* |
| 4 | **Say Cheese, Sleaze!** | Chrono-Freeze Flash (T1–T3) | Giant vintage flash-bulb camera snaps a sepia polaroid frame around the scene, freezing timer & moving clues mid-action (lobsters mid-climb, corgi mid-lick!) + tape-stop music. | *"Nobody blink. Somebody blinked."* |
| 5 | **Herring Aid** | Red-Herring Filter (T1–T3) | Pip holds up a brass ear-trumpet; all decoys go *"blub!"* and flap red fish tails, wearing tiny fish stickers (T3 lets you tap them for bonus DP + time!). | *"Something's fishy. Specifically, that."* |
| 6 | **Curl Sense** | Combo & Hot/Cold Passive (T1–T3) | Pip's `?` hair curl bends toward `!` as pointer nears a clue, pinging like a tuning fork + extending combo streak windows & score caps. | *"My hair is never wrong. My hair has a law degree."* |
| 7 | **Steady Hands** | Forgiveness Passive (T1–T3) | Widens tap snap radius +25%, forgives first misclick, softens Dizzy penalty. | *"Calculated tap. Totally meant to click that lamp."* |
| 8 | **Hunch** | Deduction Helper (T1–T3) | Lightbulb pops over Pip's head on the Case Board, crossing off a wrong deduction option & lighting up the clincher red string. | *"Wait a second… check the string!"* |

### Clue-Find Reaction Grammar
1. **Pop (0–0.2 s):** Sprite pops 130% with mustard ring; Pip's `?` curl snaps to `!`.
2. **Quip (0.2–1.2 s):** Punchy 1-line speech bubble with gibberish voice synth.
3. **Fly & Pin (1.2–1.8 s):** Polaroid thumbnail arcs along a cubic bézier onto the Case Board; pushpin *thunks* in; red string animates across.
4. **Living Portraits:** Cleared suspects put on cool sunglasses and dance; implicated suspects start nervously sweating and side-eyeing each other.

---

## 5. Viral Video Storyboards & Cover Art Briefs

> **Honesty Rule:** Every single gameplay frame in BOTH video tracks is captured directly from the real shipped build — zero fake UI, zero unimplemented mechanics.

### Track 1: CrazyGames Silent Hover Preview (18.0 s, 16:9 1920×1080 & 2:3 1080×1620)
- **Strict CrazyGames QA Compliance:** **ZERO audio stream** (verified via `ffprobe`), **frame 0 = pixel-exact static cover**, **NO promotional text overlays**, **NO black-screen transitions**, **NO default OS cursor** (uses in-engine gloved/loupe pointer).
- **Scene:** Case 1 (*S.S. Meowjesty* Cat Yacht — brightest turquoise/coral contrast for instant thumbnail pop).

| Time | Visual Beat |
|---|---|
| `0.0–0.6 s` | Static cover image held pixel-exact (matches hovered thumbnail seamlessly). |
| `0.6–1.6 s` | Seamless iris/loupe zoom-through from cover magnifier directly into live Case 1 yacht diorama (zero black frame). |
| `1.6–4.0 s` | Smooth 2.5D parallax tilt & pan across yacht deck; disco ball glints, dust motes drift, DJ cat shreds vinyl. |
| `4.0–6.2 s` | Nosy Lens sweeps over the Lobster Break-Out gag -> tap -> spotlight snaps on, lobsters freeze innocently! |
| `6.2–9.4 s` | Rapid juicy clue chain: Collar Clasp -> Selfie Stick w/ fur -> Lumpy Kale Smoothie (pops, rings, polaroids flying to Case Board). |
| `9.4–12.6 s` | **Disco Truth Lamp (UV):** Deck plunges to violet; neon handprint & glittering sandal-sock footprints illuminate step-by-step. |
| `12.6–15.4 s` | Case Board peeks: 3 red strings snap off cleared suspects -> Spotlight locks onto sweating Chip in the crowd -> tap Collar! |
| `15.4–18.0 s` | Handcuff/star burst stamp (zero text-overlay risk!), confetti explosion, Chip drops selfie stick, Biscuit faints triumphantly. |

### Track 2: Viral Shorts / TikTok / YouTube Promo (18 s, 9:16 Vertical — WITH Surprised Face + Audio!)
- **Scene:** Case 5 (*The Royal Wedding Cake Kaboom* — pure visual comedy escalation!).
- **Layout:** Full-bleed real gameplay + creator's genuine surprised reaction face in a rounded bottom-30% split or circular PiP (composited via `npm run promo:compose`).

| Time | Real In-Game Action | Surprised-Face Reaction & Voiceover | Captions & Audio |
|---|---|---|---|
| `0.0–2.0 s` | Hard open on giant wedding cake frosting crater, slow diorama tilt. | Confused deadpan: *"Okay, the royal wedding cake exploded. Standard."* | `"the wedding cake EXPLODED"` · Walking bass + snaps |
| `2.0–5.0 s` | Pinch-zoom to Frosted Guard; corgi licking his boots. Tap -> eye twitches, corgi burps! | Leaning in, eyes wide: *"Wait… is that dog EATING the guard?!"* | `"WHY IS THE DOG—"` · Comic burp SFX |
| `5.0–8.5 s` | Whip-pan to fountain; bubbles rising in rhythm. Tap -> underwater string quartet cellist surfaces, gasps, dives back! | Eyebrows sky-high, cracking up: *"They're STILL PLAYING?! UNDERWATER?!"* | `"the band is UNDERWATER"` · Muffled strings pop clear |
| `8.5–11.5 s` | Pan to Baroness; real swan serenading her stuffed-swan hat with a fish -> tap -> hat tips, swan faints! | Hands on head: *"The swan is in love with her HAT."* | `"I can't—"` · Swan honk + dramatic thud |
| `11.5–15.0 s` | Flip on **Disco Truth Lamp (UV)** -> violet wall reveals a clean **crouching human outline** behind the altar! | Jaw drops, whisper -> yell: *"Turn on the UV… NO WAY. Somebody DUCKED before it blew! They KNEW!"* | `"SOMEONE KNEW 👀"` · Sub drop + heartbeat |
| `15.0–17.0 s` | Case Board opens; red `BUSTED!` stamp trembles over the groom's portrait. | Shocked gasp: *"Wait—it's HIS wedding?!"* | `"it was the…?!"` · Rising timpani roll |
| `17.0–18.0 s` | Mid-slam cut -> End Card: `BUSTED! Hidden Clue Detective` + *"Play free on CrazyGames"* | *(off-screen)* *"NO!"* | Massive stamp **THUNK** + brass hit |

**3 Bonus A/B Viral Shorts Hooks (all real in-game scenes):**
- **Case 3 (Space Diner):** Space cow drifting past window -> toddler lassoing meatballs -> UV footprints walking on the *ceiling*!
- **Case 2 (Wax Museum):** Anatomy skeleton whisking batter -> melting opera singer -> zoom on Exhibit 13: *"WAIT… did that statue just BLINK?!"*
- **Case 6 (Submarine):** Scuba diver stuck inside claw machine -> unionized crabs -> UV golden feather: *"Why is there a PIGEON in a submarine?!"*

### Static Cover Art Briefs (3 Mandatory CrazyGames Formats)
- **Exact Sizes:** `1920×1080` (16:9), `800×1200` (2:3), `800×800` (1:1).
- **Strict Rules:** Title text ONLY (*"BUSTED! Hidden Clue Detective"* — zero *"Play"*, *"New"*, *"Free"* badges), zero outer borders, keep **top-left 25%×20% safe zone** free of faces/logo for CrazyGames portal badges. Vector SVG title lockup composited via `sharp` (never AI-garbled lettering!).
- **16:9 Landscape:** Pip right-center thrusting Nosy Lens toward viewer (magnifying tuxedo DJ cat + sweating Chip); fainted Biscuit bottom-left pointing; turquoise/coral yacht diorama behind; tilted red `BUSTED!` stamp bottom-center.
- **2:3 Portrait:** Plum-to-teal backdrop (clear top-left); giant loupe center framing 3 sweating suspects; Pip & Biscuit bottom; Gus flying top-right dropping a glowing golden feather; `BUSTED!` stamp across middle-lower seam.
- **1:1 Square:** Bold close-up of Pip's magnified eye behind the loupe, `?` hair curl rising top-right, Biscuit's nose bottom-left, mustard halftone backdrop, wide `BUSTED!` stamp along bottom.

---

## 6. Sonic Identity: "Sneaky Funk"

- **Vibe:** Cheeky, warm, tactile 104 BPM swung detective jazz played by a band that keeps knocking props over (*Pink Panther* + *Overcooked* + *Ace Attorney* comic punches — 100% original motif, zero copyrighted sound-alikes).
- **Signature 5-Note Motif:** A playful rising 5-note "question" phrase that hangs unresolved during searching (mirroring Pip's `?` curl) and ONLY resolves into a triumphant brass exclamation on the **BUSTED!** stinger!
- **Adaptive Layers (Sample-Accurate Synced Stems):**
  - `L0` (0 clues): Walking upright bass + brushed snare + finger snaps
  - `L1` (streak ≥ 2 / 3 clues): + Vibraphone comping
  - `L2` (streak ≥ 3 / 6 clues): + Muted wah-trumpet call & response
  - `L3` (streak ≥ 5 / 9 clues): + Bongos, shakers & brass stabs
  - `Tension` (final 30 s / Mastermind crunch): Woodblock 8ths + tremolo strings
  - `Biome Flavor`: Per-case ambience bed + signature accent instrument (steel drums on Yacht, theremin/harpsichord in Wax Museum, retro synth in Space Diner, lute/kazoo at Ren Faire, bubbly quartet at Wedding, sonar/accordion in Submarine).
- **Signature Audio Moments:**
  - **Clue Found:** Instant tactile cork *pop* + quantized rising vibraphone ding (climbs scale step per clue!) + pushpin *thunk*.
  - **Red Herring:** Comedic slide-whistle + wet fish *flap* + gentle wah-wah (funny, never harsh buzzer).
  - **BUSTED! (1.8 s Audio Logo):** Record scratch -> heavy sub-bass rubber-stamp **THUNK** -> brass motif resolution -> crowd cheer -> Biscuit howl!
  - **Wrong Accusation:** Stamp **THUNK** -> fanfare cracks -> deflates into sad trombone + single kazoo + cricket chirp.
  - **Accessibility & Portal Compliance:** Phone-speaker-first EQ (`300 Hz–5 kHz` clarity), `-4 to -6 dB` music ducking on SFX/voices, every audio cue paired with a visual cue for muted play, instant mute sync with `CrazyGames.SDK.game.settings.muteAudio` and ad lifecycle hooks.
