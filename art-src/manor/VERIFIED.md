# Case 1 (Manor) — Vision Verification Sign-Off

- Plate: `public/cases/manor/plate.webp` (2560x1440, 248.9 KB) — selected `cand-1` (5/5 density, integration, depth, chiaroscuro, PEGI-12).
- UV: `public/cases/manor/uv.webp` (2560x1440) — Sobel NCC alignment gate PASS (`dx=-1, dy=0, ncc=0.866`).
- Depth: `public/cases/manor/depth.webp` (640x360, 6.2 KB) — `onnx-community/depth-anything-v2-small`.
- Panels: `open-1/2/3.webp` (1600x900) — all verified; `open-2` has 4 centered quarter-width oval suspect frames; `open-3` matches `iris_biscuit_ref.jpg` with flashlight spot at `(0.77, 0.52)`.
- Vision Passes 1-3: All 18 zones (11 eye, 2 loupe, 5 UV incl. Exhibits A & B) verified on `verify/sheet.png` and `verify/overlay.png`. Zero stickers, zero overlaps.
