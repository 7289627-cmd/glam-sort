// Studio-crafted symmetrical duotone SVG icons (Block Blast / Royal Match craft).
// Chunky legible silhouettes, zero harsh black strokes, zero system emojis.

const svg = (cls: string, body: string): string =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" aria-hidden="true">${body}</svg>`;

export const ICON = {
  hand: `<svg viewBox="0 0 64 72" aria-hidden="true" stroke="#661e44" stroke-width="3" stroke-linejoin="round">
  <path d="M7 18 2 15m14-6-2-7m12 10 5-6" stroke="#ffeb89" stroke-linecap="round"/>
  <path d="M31 62C20 56 16 47 8 42c-6-6 2-12 9-8l7 4-11-22c-3-8 7-11 11-4l8 15c1-6 8-7 11-2 2-4 9-4 11 1 9-1 10 13 6 22l-2 6Z" fill="#fffaf2"/>
  <path d="M30 58q24-3 30-18l-3 13-24 9Z" stroke="none" fill="#f0bca7"/>
  <rect x="28" y="58" width="33" height="11" rx="5" transform="rotate(-18 28 58)" fill="#ff4585"/>
  <circle cx="53" cy="56" r="3" fill="#ffe272" stroke="none"/></svg>`,
  crown: svg(
    'v-ic crown',
    '<path d="M2.8 17.6h18.4l1.1-9.8-5.1 3.8L12 5.4l-5.2 6.2-5.1-3.8 1.1 9.8z" fill="#ffd94a"/><path d="M3.8 18.6h16.4a1.3 1.3 0 010 2.6H3.8a1.3 1.3 0 010-2.6z" fill="#f5a600"/><circle cx="12" cy="4.4" r="1.4" fill="#fff4b8"/><circle cx="2.5" cy="7.2" r="1.2" fill="#fff4b8"/><circle cx="21.5" cy="7.2" r="1.2" fill="#fff4b8"/>',
  ),
  star: svg(
    'v-ic star',
    '<path d="M12 2.4l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.2l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9L12 2.4z" fill="#ffd94a" stroke="#f59e0b" stroke-width="1.2" stroke-linejoin="round"/>',
  ),
  ice: svg(
    'v-ic ice-ic',
    '<path d="M12 2.5v19M2.5 12h19M5.2 5.2l13.6 13.6M18.8 5.2L5.2 18.8" stroke="#e0f7ff" stroke-width="2.1" stroke-linecap="round"/><circle cx="12" cy="12" r="3" fill="#ffffff" fill-opacity="0.85"/>',
  ),
  question: svg(
    'v-ic q-ic',
    '<path d="M9.2 9.2a3.1 3.1 0 015.8 1.5c0 2-2.6 2.5-2.6 4.4" stroke="#ffe484" stroke-width="2.7" stroke-linecap="round"/><circle cx="12.4" cy="18.6" r="1.6" fill="#ffe484"/>',
  ),
  layers: svg(
    'v-ic sm',
    '<path d="M12 3L3 8l9 5 9-5-9-5z" fill="#ffd94a"/><path d="M3 12.5l9 5 9-5M3 16.5l9 5 9-5" stroke="#ffe8a3" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  ),
  check: svg(
    'v-ic sm',
    '<path d="M5 12.5l4.5 4.5L19 7.5" stroke="#4ade80" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
  ),
  undo: svg(
    'v-ic boost-ic',
    '<path d="M9.6 5.2L3.5 10.6l6.1 5.4V12.6h4.2c2.8 0 4.6 1.5 4.6 3.7 0 1.4-.7 2.5-1.9 3.3a1 1 0 00.9 1.8c3.1-1.1 4.8-3.4 4.8-6.4 0-4.1-3.3-7.1-8.1-7.1H9.6V5.2z" fill="#ffffff"/>',
  ),
  magnet: svg(
    'v-ic boost-ic',
    '<g transform="rotate(-18 12 12)"><path d="M5.5 7.5v5.8a6.5 6.5 0 0013 0V7.5h-4v5.8a2.5 2.5 0 01-5 0V7.5h-4z" fill="#ffffff"/><rect x="5.5" y="4.2" width="4" height="3.6" rx="1.1" fill="#ffe169"/><rect x="14.5" y="4.2" width="4" height="3.6" rx="1.1" fill="#ffe169"/><path d="M12 2.2l-.7 2.2M8.8 1.8l-.6 1.7M15.2 1.8l.6 1.7" stroke="#fff2a6" stroke-width="1.6" stroke-linecap="round"/></g>',
  ),
  shuffle: svg(
    'v-ic boost-ic',
    '<path d="M17.5 3.6l3.9 3.6-3.9 3.6V8.6h-2.1c-1.8 0-2.9.9-4.1 2.9l-.6 1c-1.5 2.5-3.2 4.3-6.4 4.3H3.2a1.4 1.4 0 010-2.8h1.1c1.8 0 2.9-.9 4.1-2.9l.6-1c1.5-2.5 3.2-4.3 6.4-4.3h2.1V3.6z" fill="#ffffff"/><path d="M17.5 13.2l3.9 3.6-3.9 3.6v-2.2h-2.1c-2 0-3.5-.7-4.7-2l1.7-2.4c.8.9 1.7 1.6 3 1.6h2.1v-2.2zM3.2 6.8h1.1c2 0 3.5.7 4.7 2L7.3 11.2c-.8-.9-1.7-1.6-3-1.6H3.2a1.4 1.4 0 010-2.8z" fill="#d8fff0"/>',
  ),
  adPlay: svg(
    'v-ic sm',
    '<rect x="2.5" y="4.5" width="19" height="15" rx="3.8" fill="rgba(255,255,255,0.22)" stroke="#fff" stroke-width="2"/><polygon points="10,8.5 16.5,12 10,15.5" fill="#fff"/>',
  ),
  play: svg('v-ic sm', '<polygon points="6.5,4.5 19.5,12 6.5,19.5" fill="currentColor"/>'),
  vol: svg(
    'v-ic',
    '<path d="M10.5 5.5L6 9.5H3.2a1 1 0 00-1 1v3a1 1 0 001 1H6l4.5 4a1 1 0 001.7-.7V6.2a1 1 0 00-1.7-.7z" fill="currentColor"/><path d="M15.4 8.6a4.8 4.8 0 010 6.8M18.2 6.2a8.2 8.2 0 010 11.6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  ),
  mute: svg(
    'v-ic',
    '<path d="M10.5 5.5L6 9.5H3.2a1 1 0 00-1 1v3a1 1 0 001 1H6l4.5 4a1 1 0 001.7-.7V6.2a1 1 0 00-1.7-.7z" fill="currentColor"/><path d="M16 9l5 6m0-6l-5 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  ),
  gear: svg(
    'v-ic',
    '<path d="M19.4 13.5a7.7 7.7 0 000-3l2-1.5-2-3.4-2.3.9a7.6 7.6 0 00-2.6-1.5L14 2.5h-4l-.5 2.5a7.6 7.6 0 00-2.6 1.5l-2.3-.9-2 3.4 2 1.5a7.7 7.7 0 000 3l-2 1.5 2 3.4 2.3-.9a7.6 7.6 0 002.6 1.5l.5 2.5h4l.5-2.5a7.6 7.6 0 002.6-1.5l2.3.9 2-3.4-2-1.5z" fill="currentColor"/><circle cx="12" cy="12" r="3.2" fill="#2d1044"/>',
  ),
  restart: svg(
    'v-ic sm',
    '<path d="M4.5 12a7.5 7.5 0 102.2-5.3L4.5 9" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.5 4.5V9h4.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  ),
  bolt: svg('v-ic sm', '<polygon points="13,2 4.5,13.5 11.5,13.5 10.5,22 19.5,10.5 12.5,10.5" fill="#ffe066"/>'),
  lock: svg(
    'v-ic sm',
    '<rect x="5" y="11" width="14" height="9.5" rx="2.5" stroke="currentColor" stroke-width="2.2"/><path d="M8.5 11V8a3.5 3.5 0 017 0v3" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  ),
} as const;
