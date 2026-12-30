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
- **Music** (`bgm` for the year, `bgm-winter` for the winter version), `buy` and `shuffle`: AI-generated for this game with the sound tool in ChatGPT, Dec 30, 2026.
- **Taps** (`tap`, `click`, `warn`): made by our own script `art-src/sound/make-taps.py`, Dec 30, 2026. The touch at the start of `tap` and `click` is cut from a sound generated for this game with ElevenLabs, the rest is calculated.
- **Effects** (`pop`, `sparkle`, `undo`, `win`, `fail`) and the **voice** (`vo-…`): AI-generated for this game with ElevenLabs, Dec 30, 2026. The voice is a made-up one, designed from a written description. It is nobody's real voice. Each line plays under its own word. With Reduce Motion on, the game draws no big words, and the voice still speaks.
- The takes that were chosen and the script that makes the game's files from them are in `art-src/sound/` (`make-sounds.py`). It also holds the four voices that were not chosen.
- **Ice** (`ice-1`, `ice-2`): recordings of a small glass pane breaking, `bfh1_glass_breaking_02` and `_05`, from "75 CC0 breaking / falling / hit sfx" by rubberduck (opengameart.org), CC0 1.0.
- **Magnet** (`magnet`): `Classic Swish 1` from "Micro Pack - Organic Wooshes" (opengameart.org), CC0 1.0. The recordings used for the ice and the Magnet and our script are in `art-src/sound/`.
- **Combo note** (`marimba-c5`), from the winter release on: cut from a marimba recording in VSCO 2 Community Edition (CC0 1.0). The recording, its licence and our script are in `art-src/sound/`. Running the script again on Dec 25, 2026 gave this exact file.
- **What ElevenLabs allows**, read on Dec 25, 2026: the sounds and voices here were made on a paid plan. Such sounds may be used commercially, also in games and after the plan ends ([help page](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform)). No credit line is required. The sound files may not be offered on their own. No music from ElevenLabs is left in the game.
- **What OpenAI allows**, read on Dec 30, 2026: what ChatGPT makes belongs to the person who asked for it ([terms of use](https://openai.com/policies/terms-of-use/)). The page on [making sound in ChatGPT](https://help.openai.com/en/articles/20001764-generating-sound-in-chatgpt-and-codex) names games as a use. It has no line of its own about games with ads.
