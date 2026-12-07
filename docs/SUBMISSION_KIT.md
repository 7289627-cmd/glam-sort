# CrazyGames Submission Kit — BUSTED! Midnight Mysteries (V2)

## Listing Metadata
- **Title:** BUSTED! Midnight Mysteries
- **Tagline:** Search hand-painted crime scenes, sweep UV blacklight clues, crush evidence, and unmask the culprit.
- **Genre:** Hidden Object · Puzzle · Mystery · Detective
- **Platforms:** Desktop Web & Mobile Web (HTML5, responsive 16:9 / portrait, WebGL2 + Canvas 2D fallback)
- **Age Rating:** PEGI-12 clean — cozy-noir whodunnit mysteries (no blood, no corpses, no weapons, no alcohol/gambling/smoking).

## Short Description
Step into 1920s midnight mysteries with Detective Iris Vale and her bloodhound Agent Biscuit! Explore four lush hand-painted 2.5D crime scenes, inspect tiny clues with a 2.5× brass loupe, uncover invisible UV blacklight traces, crack 15-second forensic micro-games, and match tiles in Evidence Crush to narrow four suspects down to one culprit.

## Launch Content (4 Cases + Daily Remix)
1. **Case 1 — The Sleeping Billionaire** (*Thornwick Manor · 11:52 PM*): Spiked cocoa, brass wall safe, 4 manor guests.
2. **Case 2 — Vanished Between Stations** (*Nightingale Express · 2:10 AM*): Missing violinist and Stradivarius aboard a snowbound Pullman car.
3. **Case 3 — The Crimson Mask Heist** (*The Aurelian Gala · Midnight*): Stolen Heart of Saffron jewel behind four Venetian masks.
4. **Case 4 — The Keeper Who Vanished** (*Gullrock Light · 1:40 AM*): Extinguished storm beacon and smuggler conspiracy.
5. **Daily Remix:** Unlocks after solving Case 1 — deterministic UTC daily challenges alternating *Blackout* and *Rush* modifiers with streak tracking.

## CrazyGames SDK v3 Integration
- Strict lifecycle ordering: `init()` → `loadingStart()` → `loadingStop()` → `gameplayStart()` on live play; `gameplayStop()` on pause, ad break, lab failure, and result screens.
- `happytime()` fires on each solved case (*BUSTED!*).
- `CrazyGames.SDK.game.settings.muteAudio` synced at boot and live via `addSettingsChangeListener`.
- `CrazyGames.SDK.data` persistence with automatic `localStorage` fallback.
- Rewarded ads offered only on non-gameplay screens (`Result` +1 all skills, `Lab Out of Moves` +5 moves), automatically hidden when adblock is detected or in Basic Launch (`VITE_ADS=off`).
- Midgame ad triggers only on *Result → Next Case* after `>= 2` solved cases and `>= 180s` cooldown.
- Zero custom fullscreen buttons; zero rewarded ads during active play.

## Store Assets (`store-assets/`)
- `cover-16x9.png` / `.jpg` (`1920×1080`) + `cover-16x9-variantB.png` (A/B variant)
- `cover-2x3.png` / `.jpg` (`800×1200`)
- `cover-1x1.png` / `.jpg` (`800×800`)
- `hover-16x9.mp4` (`1920×1080`, 18.0s, silent 0 audio streams, frame 0 matches 16:9 cover)
- `hover-2x3.mp4` (`1080×1620`, 18.0s, silent 0 audio streams, frame 0 matches 2:3 cover)
- `promo-viral-9x16.mp4` (`1080×1920`, 18.0s, synced audio + 4-stage surprised gamer reaction overlay)

## Release Bundles (`releases/`)
- `releases/busted-crazygames-basic.zip` (`dist-crazygames-basic`, `VITE_ADS=off` for Basic Launch QA)
- `releases/busted-crazygames-full.zip` (`dist-crazygames`, full SDK v3 ads enabled)
- `releases/busted-itch.zip` (`dist-itch`, standalone build)
