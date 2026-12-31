import { BOUTIQUE_STATIONS, nextUpgrade } from '../core/cg-boutique';
import type { BoutiqueStation } from '../core/cg-boutique';
import { hardness } from '../core/cg-hard';
import { giftAt, nextGift } from '../core/cg-stage';
import type { CgModal, CgState } from '../core/cg-types';
import { playButton, shopArgs, WHY } from './boutique';
import { ICON } from './icons';
import { fixture } from './salon';
import { seasonText } from './season';

type Clear = Extract<CgModal, { kind: 'clear' }>;

export function starIcons(n: number): string {
  return [1, 2, 3].map((i) => `<span class="cg-st${i <= n ? ' lit' : ''}">${ICON.star}</span>`).join('');
}

/** The room stays in the page behind the board, so the picture here brings its own colors along. */
const piece = (st: BoutiqueStation, level: number, own = ''): string =>
  `<span class="cg-win-piece nx-pic lv-${level}${own}" data-prize="${st.id}">${fixture(st, level, 'win-')}</span>
    <h2>${seasonText(st.name)}</h2>`;

const bank = (s: CgState): string => `<span data-bank>You have ${s.save.stars}★</span>`;
// While a piece is for sale that is the one bright button, and playing on is the quiet one.
const ahead = (m: Clear): string => {
  const hard = hardness(m.stage + 1, 'journey');
  return `PLAY STAGE ${m.stage + 1}${hard === null ? '' : ` · ${hard}`}`;
};
const playOn = (m: Clear, look = 'green'): string =>
  `<button type="button" class="cta-btn ${look}" data-act="nextStage">${ICON.play} ${m.isDaily ? 'CONTINUE JOURNEY' : ahead(m)}</button>`;
const daily = (s: CgState, m: Clear): string =>
  m.bonusStars > 0
    ? `<span class="cg-bonus-pill">+${m.bonusStars}★ DAILY BONUS + 1 MAGNET!<br>DAILY STREAK ${s.save.dailyStreak} · BEST ${s.save.dailyBest}</span>`
    : '';

const gift = (id: string, text: string): string =>
  `<p class="lead nx-gift"><img alt="" src="./ui/${id}.webp">${text}</p>`;
/** Every third new stage in a row pays a power-up. Until then the dots say how far it is. */
function winRow({ streak = 0 }: Clear, dots: boolean): string {
  const won = giftAt(streak);
  if (won !== null) return gift(won, `${streak} wins in a row: +1 free ${won}`);
  if (streak === 0 || !dots) return '';
  const lit = [0, 1, 2].map((i) => `<i${i < streak % 3 ? ' class="lit"' : ''}></i>`).join('');
  return `<p class="lead cg-win-row">Wins in a row ${lit}<img alt="free ${nextGift(streak)}" src="./ui/${nextGift(streak)}.webp"></p>`;
}

// What the missing stars would have taken.
function starRule(stars: number): string {
  if (stars >= 3) return '';
  return `<p class="cg-star-rule">${stars < 2 ? 'No Continue: 2 stars.<br>' : ''}End on a combo: 3 stars.</p>`;
}

function title(m: Clear): string {
  if (m.isDaily) return 'GLAMOROUS! DAILY COMPLETE';
  const hard = hardness(m.stage, 'journey');
  return hard === null ? `GLAMOROUS! STAGE ${m.stage} CLEAR` : `${hard} STAGE ${m.stage} CLEAR!`;
}
const won = (m: Clear): string => `<div class="pill-tag best">${title(m)}</div>
    <div class="cg-clear-stars">${starIcons(m.stars)}</div>`;

const BOUGHT = ['NEW IN YOUR BOUTIQUE', 'EVEN PRETTIER!', 'PERFECT!'] as const;
/** Just bought on this card. One a card: whoever has more stars finds the rest in the boutique. */
function showBought(s: CgState, st: BoutiqueStation): string {
  const level = s.save.boutique[st.id];
  const reward = st.rewards[level - 1] ?? 'magnet';
  return `<div class="pill-tag best">${BOUGHT[level - 1] ?? BOUGHT[0]}</div>
    ${piece(st, level, ' own')}
    ${gift(reward, `+1 free ${reward}`)}
    <div class="btn-stack">${playButton(s)}</div>`;
}

function showNext(s: CgState, m: Clear, next: NonNullable<ReturnType<typeof nextUpgrade>>): string {
  return `${won(m)}
    ${piece(next.st, next.level + 1)}
    ${next.level > 0 ? `<span class="nx-why">${WHY[next.level] ?? ''}</span>` : ''}
    <p class="lead">${bank(s)}</p>
    ${daily(s, m)}${winRow(m, false)}
    <div class="btn-stack">
      <button type="button" class="cta-btn green pulse-cta" ${shopArgs(next)}>GET IT FOR ${next.cost} ${ICON.star}</button>
      ${playOn(m, 'ghost')}
    </div>`;
}

const showScore = (s: CgState, m: Clear): string => `${won(m)}
    ${starRule(m.stars)}
    <h2>${seasonText(m.layoutName).toLowerCase()}</h2>
    <div class="win-score">+${m.pts.toLocaleString()}</div>
    <p class="lead">+${m.stars + m.bonusStars}★ · ${bank(s)}</p>
    ${daily(s, m)}${winRow(m, true)}
    <div class="btn-stack">${playOn(m)}</div>`;

/** The next piece of the boutique if the stars are enough for it, otherwise the score. Never both. */
export function renderWinCard(s: CgState, m: Clear): string {
  const bought = BOUTIQUE_STATIONS.find((st) => st.id === m.bought);
  const next = nextUpgrade(s.save.boutique);
  const offer = next !== null && next.cost <= s.save.stars ? showNext(s, m, next) : showScore(s, m);
  return `<div class="modal-backdrop"><div class="card cg-clear-card">${bought ? showBought(s, bought) : offer}</div></div>`;
}
