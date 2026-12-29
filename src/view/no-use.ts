import { setBanner } from './ambient';
import { playFxSound } from './sound';

function callOut(text: string, sub: string): void {
  const [x, y] = [window.innerWidth / 2, window.innerHeight * 0.42];
  setBanner({ text, sub, x, y, t: 0, dur: 1.18, col: '#ffd166', big: true, priority: 1 });
  playFxSound({ kind: 'warn' });
}
/** The callout and warning sound for a booster that has nothing to act on. */
export const sayNoUse = (booster: string): void => callOut(`NOTHING TO ${booster.toUpperCase()}`, '');
export const sayNoneLeft = (booster: string): void =>
  callOut(`NO ${booster.toUpperCase()}S LEFT`, 'WIN MORE BY PLAYING');
