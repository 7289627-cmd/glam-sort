import { hardness } from '../core/cg-hard';
import type { CgState } from '../core/cg-types';
import { ICON } from './icons';
import { seasonText } from './season';

// Said above the tray until the first match, on the stages where something new turns up.
function tipFor(s: CgState): readonly [string, string] {
  const hard = hardness(s.spec.wave, s.mode);
  if (hard !== null) return [`${hard === 'HARD' ? 'Hard' : 'Super hard'} stage`, 'Save a power-up for the end'];
  if (s.mode === 'daily' || s.spec.wave === 3) return ['Frozen tiles', 'Every match melts 2 ice tiles'];
  if (s.spec.wave === 2) return ['Hidden tiles', '? tiles turn over when nothing covers them'];
  return ['Match 3', 'Tap identical tiles'];
}

function progress(root: HTMLElement, s: CgState): string {
  const left = s.totalTriples - s.cleared;
  const count = `${s.cleared} / ${s.totalTriples} matches`;
  const tip = root.querySelector<HTMLElement>('.cg-tip');
  if (tip) {
    tip.classList.toggle('progress', s.cleared > 0);
    const [head, line] = s.cleared > 0 ? ['Collected', count] : tipFor(s);
    tip.classList.toggle('rule', head === 'Match 3');
    tip.innerHTML = `<span>${head}</span><b>${line}</b>`;
  }
  if (left === 1) return 'Final match!';
  return left > 0 && left <= 3 ? `${left} matches left` : count;
}
function stageName(s: CgState): string {
  const hard = hardness(s.spec.wave, s.mode);
  if (s.mode === 'daily') return 'DAILY';
  return `${hard === 'HARD' ? 'HARD STAGE' : (hard ?? 'STAGE')} ${s.spec.wave}`;
}
export function patchCgHeaderMeta(studio: HTMLElement, s: CgState): void {
  const stageLbl = studio.querySelector<HTMLElement>('[data-cg-stage-lbl]');
  if (stageLbl) stageLbl.textContent = stageName(s);
  studio.classList.toggle('hard-stage', hardness(s.spec.wave, s.mode) !== null);
  const layLbl = studio.querySelector<HTMLElement>('[data-cg-layout-lbl]');
  if (layLbl) layLbl.textContent = seasonText(s.spec.layoutName).toLowerCase();
  const leftLbl = studio.querySelector<HTMLElement>('[data-cg-left]');
  if (leftLbl) leftLbl.textContent = progress(studio, s);
  const mute = studio.querySelector<HTMLElement>('[data-mute-btn]');
  if (mute) mute.innerHTML = s.save.muted ? ICON.mute : ICON.vol;
}
