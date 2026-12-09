// Hand-crafted symmetrical geometric vector icons (Block Blast / Royal Match craft).
// Zero raster AI icon slop, zero system emojis.

const svg = (cls: string, body: string): string =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" aria-hidden="true">${body}</svg>`;

export const ICON = {
  crown: svg(
    'v-ic crown',
    '<path d="M3 18h18l1.2-10.2-5.1 4-5.1-6.5-5.1 6.5-5.1-4L3 18z" fill="#ffd84d" stroke="#5a2b00" stroke-width="1.8" stroke-linejoin="round"/><rect x="4" y="18.2" width="16" height="2.6" rx="1.3" fill="#ffae1a" stroke="#5a2b00" stroke-width="1.5"/>',
  ),
  undo: svg(
    'v-ic',
    '<path d="M9.5 7.5L4.5 12l5 4.5" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.5 12h9a5 5 0 010 10h-2.5" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/>',
  ),
  magnet: svg(
    'v-ic',
    '<path d="M6 4v8a6 6 0 0012 0V4" stroke="#fff" stroke-width="3.2" stroke-linecap="butt"/><rect x="4.3" y="3.5" width="3.4" height="4" rx="1" fill="#ffe066"/><rect x="16.3" y="3.5" width="3.4" height="4" rx="1" fill="#ffe066"/>',
  ),
  shuffle: svg(
    'v-ic',
    '<path d="M16 4l3.5 3.5L16 11" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.5 17c3.5 0 5.5-9.5 10-9.5h4.5" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path d="M16 13l3.5 3.5L16 20" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.5 7.5c2.2 0 3.7 2.2 5 4.8m1.6 2.8c1 1.4 2.1 1.9 3.4 1.9h4.5" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>',
  ),
  adPlay: svg(
    'v-ic sm',
    '<rect x="2.5" y="4.5" width="19" height="15" rx="3.5" fill="rgba(255,255,255,0.22)" stroke="#fff" stroke-width="2"/><polygon points="10,8.5 16.5,12 10,15.5" fill="#fff"/>',
  ),
  play: svg('v-ic sm', '<polygon points="7,5 19,12 7,19" fill="currentColor"/>'),
  vol: svg(
    'v-ic',
    '<path d="M10.5 5.5L6 9.5H3v5h3l4.5 4v-13z" fill="currentColor"/><path d="M15 8.5a5 5 0 010 7M18 6a8.5 8.5 0 010 12" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  ),
  mute: svg(
    'v-ic',
    '<path d="M10.5 5.5L6 9.5H3v5h3l4.5 4v-13z" fill="currentColor"/><path d="M16 9l5 6m0-6l-5 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  ),
  pause: svg(
    'v-ic',
    '<rect x="6" y="5" width="4.2" height="14" rx="1.6" fill="currentColor"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.6" fill="currentColor"/>',
  ),
  palette: svg(
    'v-ic',
    '<circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="2.2"/><circle cx="9.2" cy="9.5" r="1.4" fill="currentColor"/><circle cx="14.5" cy="9.2" r="1.4" fill="currentColor"/><circle cx="15.5" cy="14" r="1.4" fill="currentColor"/><circle cx="9.5" cy="14.5" r="1.4" fill="currentColor"/>',
  ),
  restart: svg(
    'v-ic sm',
    '<path d="M4.5 12a7.5 7.5 0 102.2-5.3L4.5 9" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.5 4.5V9h4.5" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
  ),
  bolt: svg('v-ic sm', '<polygon points="13,2 4.5,13.5 11.5,13.5 10.5,22 19.5,10.5 12.5,10.5" fill="#ffe066"/>'),
  lock: svg(
    'v-ic sm',
    '<rect x="5" y="11" width="14" height="9.5" rx="2.5" stroke="currentColor" stroke-width="2.2"/><path d="M8.5 11V8a3.5 3.5 0 017 0v3" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  ),
} as const;
