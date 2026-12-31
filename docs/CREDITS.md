# Credits & Third-Party Licenses

# GLAM SORT! (current game)

Written Dec 24, 2026 from the project's saved history. "Not recorded" means we could not show where something came from.

## Typography
- **Playfair Display** (`@fontsource/playfair-display`, SIL Open Font License 1.1), served from the game itself.

## Art
- **18 item pictures** (`public/items/`): AI-generated for this game on Dec 7, 2026, then cut out. The image model was not recorded. On Dec 28, 2026 we repainted two of them ourselves: the bag has the heart from our crown as its clasp, and the camera has a cream stripe.
- **Backgrounds, flame, star, booster icons and lettering** (`public/ui/*.webp`, except the winter ones): AI-generated for this game, Dec 7 to 9, 2026. The image model was not recorded.
- **Winter backgrounds** (`winter-wide.webp`, `winter-portrait.webp`): AI-generated on Dec 24, 2026 with OpenAI's gpt-image in ChatGPT. The original files in `art-src/winter/` carry that record inside them.
- **Six winter item pictures** (bear, headphones, heel, latte, loupe, potion): painted for this game on Dec 24, 2026 by an AI image agent. The files carry no record of the image model.
- **Snow and winter boutique windows** (`snow-*.svg`, `winter-salon.svg`): drawn by our own script, `art-src/winter/draw.mjs`.
- **Boutique scene** (`salon.svg`): a vector drawing added with the redesign on Dec 24, 2026. How it was made was not recorded.
- **Store icons, covers and feature graphic** (`releases/store-art/`): added Dec 9, 2026. How they were made was not recorded.

## Sound
- **Music and effects** (`bgm`, `tap`, `pop`, `sparkle`, `shuffle`, `undo`, `click`, `warn`, `win`, `fail`): AI-generated for this game with ElevenLabs, Dec 8, 2026.
- **Two voices** (`vo-bright-…`, `vo-warm-…`): AI-generated for this game with ElevenLabs, Dec 9 to 31, 2026. The bright one is their ready-made voice "Jessica". The warm one is a made-up voice, designed from a written description. Neither is a recording of a real person's performance. Each line plays under its own words on the screen. The takes that were chosen and the script that makes the game's files from them are in `art-src/sound/` (`make-voices.py`).
- **Ice** (`ice-1`, `ice-2`): recordings of a small glass pane breaking, `bfh1_glass_breaking_02` and `_05`, from "75 CC0 breaking / falling / hit sfx" by rubberduck (opengameart.org), CC0 1.0.
- **Magnet** (`magnet`): `Classic Swish 1` from "Micro Pack - Organic Wooshes" (opengameart.org), CC0 1.0. The recordings used for the ice and the Magnet and our script are in `art-src/sound/`.
- **Combo note** (`marimba-c5`), from the winter release on: cut from a marimba recording in VSCO 2 Community Edition (CC0 1.0). The recording, its licence and our script are in `art-src/sound/`. Running the script again on Dec 25, 2026 gave this exact file.
- **What ElevenLabs allows**, read on Dec 25, 2026: the sounds and voices here were made on a paid plan. Such sounds may be used commercially, also in games and after the plan ends ([help page](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform)). If `bgm` counts as Eleven Music, it may be used in a game with ads as long as the game has earned less than $500,000 and its maker less than $1,000,000 in the last year ([music terms](https://elevenlabs.io/music-terms), updated Oct 9, 2026, read again on Dec 31, 2026). No credit line is required. The sound files may not be offered on their own.
