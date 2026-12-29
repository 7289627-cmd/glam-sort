import type { CgState } from '../core/cg-types';
import { preloadItems } from './fx';
import { isWinter } from './season';
import { prepareAudio } from './sound';

/*
 * What is loaded when. Asked for all at once, everything arrives late together on a slow line. So first comes only
 * what the opening screen shows, and the board opens when its tiles have their pictures. The rest follows during play.
 */
const LONGEST_WAIT_MS = 3000;
const kept: HTMLImageElement[] = [];
let longestWait: Promise<unknown> | undefined;

function keepPicture(name: string): Promise<unknown> {
  const im = new Image();
  im.src = `./ui/${name}`;
  kept.push(im);
  return im.decode().catch(() => undefined);
}

/**
 * Resolves when every tile that shows a picture has it, or on a line that is worse than slow after LONGEST_WAIT_MS.
 * The wait counts from the first call: the board is asked for again when the portal has answered.
 */
export function loadBoard(s: CgState): Promise<unknown> {
  const shown = [...s.tiles.filter((t) => !t.mystery), ...s.tray].map((t) => t.kind);
  const pictures = preloadItems([...new Set(shown)]);
  longestWait ??= new Promise((resolve) => window.setTimeout(resolve, LONGEST_WAIT_MS));
  return Promise.race([pictures, longestWait]);
}

const arrived = (im: HTMLImageElement): Promise<unknown> =>
  new Promise((resolve) => {
    if (im.complete) resolve(true);
    for (const end of ['load', 'error']) im.addEventListener(end, resolve, { once: true });
  });

/** The icons on screen, the sounds of a first match, then the other pictures, and voices and music at the end. */
export async function loadRest(): Promise<void> {
  void prepareAudio([]);
  await Promise.all(Array.from(document.images, arrived));
  await prepareAudio(['tap', 'click', 'pop', 'marimba-c5', 'sparkle']);
  await preloadItems();
  // The room and the star are there when the shop first opens.
  await Promise.all([isWinter() ? 'winter-salon.svg' : 'salon.svg', 'star.webp'].map(keepPicture));
  await prepareAudio();
}
