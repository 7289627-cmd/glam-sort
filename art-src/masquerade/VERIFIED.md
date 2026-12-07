# Case 3 — Masquerade (The Crimson Mask Heist) Vision Verification Sign-Off

- Plate: `public/cases/masquerade/plate.webp` (2560x1440, 269.4 KB)
- UV: `public/cases/masquerade/uv.webp` (2560x1440, 189.1 KB, Sobel NCC alignment gate PASS: `dx=-1, dy=0, ncc=0.875`)
- Depth: `public/cases/masquerade/depth.webp` (640x360, 4.3 KB, `depth-anything-v2-small`)
- Panels: `open-1.webp` (99.7 KB), `open-2.webp` (113.0 KB), `open-3.webp` (97.0 KB)
- Total: 0.75 MB (`npm run art:check -- masquerade` PASS)
- Vision Pass 3 (`art-src/masquerade/verify/sheet.png` + `overlay.png`): All 18 zones (11 eye + 2 loupe + 5 UV, including Exhibit A `case-lock` and Exhibit B `dance-card`) verified visually as unique, dead-center, and genuinely painted-in with zero stickers and zero overlaps.
