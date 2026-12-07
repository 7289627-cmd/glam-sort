import type { CaseId, Sfx } from '../core/types';

export type MuteSource = 'user' | 'portal' | 'ad';
export type MusicMood = 'none' | 'calm' | 'tense';
const SFX_MAP = new Map<string, string>(
  'tap:ui_tap,find:clue_found,exhibit:clue_loupe,miss:misclick_soft,lens:loupe_on,skill:biscuit_fetch,match:combo_step,special:combo_max,crack:stars_tick,busted:stg_busted,wrong:stg_wrong,page:ui_open,thunder:freeze_flash'
    .split(',')
    .map((p) => [p.split(':')[0] ?? '', p.split(':')[1] ?? '']),
);
const AMB: Readonly<Record<CaseId, string>> = {
  manor: 'museum',
  express: 'submarine',
  masquerade: 'diner',
  lighthouse: 'yacht',
};
const MUS: Readonly<Record<MusicMood, string | null>> = {
  none: null,
  calm: './audio/music/sneaky_l0.mp3',
  tense: './audio/music/sneaky_tension.mp3',
};
let ctx: AudioContext | null = null;
let vol = { music: 0.7, sfx: 0.85 };
const mutes: Record<MuteSource, boolean> = { user: false, portal: false, ad: false };
const bufs = new Map<Sfx, AudioBuffer>();
let [mEl, aEl]: [HTMLAudioElement | null, HTMLAudioElement | null] = [null, null];
let [mood, amb]: [MusicMood, CaseId | null] = ['none', null];
export const isMuted = (): boolean => mutes.user || mutes.portal || mutes.ad;
const sync = (): void => {
  const m = isMuted();
  if (mEl) mEl.volume = m ? 0 : vol.music * 0.45;
  if (aEl) aEl.volume = m ? 0 : vol.music * 0.28;
};
export const setMute = (src: MuteSource, on: boolean): void => {
  mutes[src] = on;
  sync();
};
export const setVolumes = (music: number, sfx: number): void => {
  vol = { music, sfx };
  sync();
};
export function unlockAudio(): void {
  if (!ctx && typeof AudioContext !== 'undefined') ctx = new AudioContext();
  if (ctx?.state === 'suspended') void ctx.resume();
  sync();
  for (const el of [mEl, aEl]) if (el?.paused === true) void el.play().catch(() => undefined);
}
export function playSfx(id: Sfx): void {
  if (isMuted() || !ctx) return;
  const c = ctx;
  const hit = bufs.get(id);
  const p = hit
    ? Promise.resolve(hit)
    : fetch(`./audio/sfx/${SFX_MAP.get(id) ?? 'ui_tap'}.mp3`)
        .then((r) => r.arrayBuffer())
        .then((b) => c.decodeAudioData(b))
        .then((d) => (bufs.set(id, d), d))
        .catch(() => null);
  void p.then((buf) => {
    if (!buf || isMuted()) return;
    const [src, g] = [c.createBufferSource(), c.createGain()];
    [g.gain.value, src.buffer] = [vol.sfx, buf];
    src.connect(g);
    g.connect(c.destination);
    src.start();
  });
}
function swap(prev: HTMLAudioElement | null, url: string | null): HTMLAudioElement | null {
  prev?.pause();
  if (url === null) return null;
  const el = new Audio(url);
  el.loop = true;
  sync();
  void el.play().catch(() => undefined);
  return el;
}
export function setMusic(m: MusicMood, a: CaseId | null): void {
  if (m !== mood) [mood, mEl] = [m, swap(mEl, MUS[m])];
  if (a !== amb) [amb, aEl] = [a, swap(aEl, a === null ? null : `./audio/amb/${AMB[a]}.mp3`)];
}
