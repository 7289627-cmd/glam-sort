# Case 2 — Express (Vanished Between Stations) Vision Verification Sign-Off

- Plate: `public/cases/express/plate.webp` (2560x1440, 249.7 KB)
- UV: `public/cases/express/uv.webp` (2560x1440, 177.9 KB, Sobel NCC alignment gate PASS: `dx=-1, dy=0, ncc=0.870`)
- Depth: `public/cases/express/depth.webp` (640x360, 5.4 KB, `depth-anything-v2-small`)
- Panels: `open-1.webp` (72.5 KB), `open-2.webp` (141.4 KB), `open-3.webp` (129.1 KB)
- Total: 0.76 MB (`npm run art:check -- express` PASS)
- Vision Pass 3 (`art-src/express/verify/sheet.png` + `overlay.png`): All 18 zones (11 eye + 2 loupe + 5 UV, including Exhibit A `torn-note` and Exhibit B `handle-glow`) verified visually as unique, dead-center, and genuinely painted-in with zero stickers and zero overlaps.
