import { BOUTIQUE_STATIONS, nextUpgrade } from '../core/cg-boutique';
import type { NextUpgrade } from '../core/cg-boutique';
import { stageAhead } from '../core/cg-navigation';
import type { CgState } from '../core/cg-types';
import { ICON } from './icons';
import { fixture } from './salon';
import { seasonText } from './season';

/** What the next piece does for the room: it is new, it gets a second thing on it, or a third. */
export const WHY = ['NEW', 'MAKE IT PRETTIER', 'MAKE IT PERFECT'] as const;

export const shopArgs = (next: NextUpgrade): string =>
  `data-act="upgradeStation" data-arg="${next.st.id}" data-price="${next.cost}"`;

function renderPiece(s: CgState, st: (typeof BOUTIQUE_STATIONS)[number], next: NextUpgrade | null): string {
  const mine = next !== null && next.st.id === st.id;
  const tap = mine && s.save.stars >= next.cost ? ` ${shopArgs(next)}` : '';
  const level = s.save.boutique[st.id];
  return `<span class="cg-station lv-${level}${mine ? ' next' : ''}" data-station="${st.id}"${tap}><span class="st-pedestal">${fixture(st, level)}</span></span>`;
}

/** It can take the place of the price, so cg-app.ts lets no double tap through to it. */
export const playButton = (s: CgState): string =>
  `<button type="button" class="cta-btn green cg-room-play" data-act="switchTab" data-arg="play">${ICON.play} PLAY STAGE ${stageAhead(s)}</button>`;

function renderNext(s: CgState, next: NextUpgrade): string {
  const { st, level, cost, reward } = next;
  const have = Math.min(s.save.stars, cost);
  const ready = have === cost;
  const button = ready
    ? `<button type="button" class="cta-btn green pulse-cta cg-next-buy" ${shopArgs(next)}>GET IT FOR ${cost} ${ICON.star}</button>`
    : playButton(s);
  const stars = `<div class="nx-stars"><div class="cg-prog-track"><i style="width:${Math.round((have / cost) * 100)}%"></i></div><b>${have} / ${cost}</b>${ICON.star}</div>`;
  return `<div class="cg-next">
    <span class="nx-pic lv-${level + 1}">${fixture(st, level + 1)}</span>
    <div class="nx-text"><span class="nx-why">${WHY[level] ?? WHY[0]}</span><h2>${seasonText(st.name)}</h2>
      ${ready ? '' : stars}
      <p class="nx-gift"><img alt="" src="./ui/${reward}.webp">+1 free ${reward}</p></div>
    ${button}
  </div>`;
}

const renderFinished = (s: CgState): string => `<div class="cg-next done">
    <div class="nx-text"><span class="nx-why">FINISHED</span><h2>Your boutique is perfect!</h2></div>
    ${playButton(s)}
  </div>`;

/** The room fills up piece by piece. Below it stands one thing to get and one button. */
export function renderBoutiqueRoom(s: CgState): string {
  const next = nextUpgrade(s.save.boutique);
  const pieces = BOUTIQUE_STATIONS.map((st) => renderPiece(s, st, next)).join('');
  return `<section class="cg-boutique-view" aria-label="${seasonText('La Boutique')}">
    <div class="cg-room-canvas" aria-hidden="true"><div class="salon-window"></div>${pieces}</div>
    ${next === null ? renderFinished(s) : renderNext(s, next)}
  </section>`;
}
