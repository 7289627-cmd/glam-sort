# Credits & Third-Party Licenses — BUSTED! Midnight Mysteries (V2)

## Typography
- **Playfair Display** (`@fontsource/playfair-display`, SIL Open Font License 1.1) — self-hosted via Vite build.
- **Special Elite** (`@fontsource/special-elite`, Apache License 2.0) — self-hosted via Vite build.

## Depth Estimation Pipeline (Build-Time Only)
- **Depth Anything V2 Small** (`onnx-community/depth-anything-v2-small`, Apache License 2.0) run offline via `@huggingface/transformers` to bake `public/cases/<id>/depth.webp` maps. Not bundled in client builds.

## Original Art & Audio
- All 4 crime-scene day plates, UV blacklight plates, 12 cold-open/lineup cutscene panels, Evidence Crush tile atlas, Detective Iris Vale & Agent Biscuit cast designs, and store cover key art were created specifically for *BUSTED! Midnight Mysteries*.
- All sound effects, background music loops, and room ambiences in `public/audio/` are original/project-licensed assets bundled cleanly into the release builds.

## Tooling
- TypeScript, Vite, ESLint (`typescript-eslint`), Prettier, Vitest, Playwright, Sharp, FFmpeg, fflate.
