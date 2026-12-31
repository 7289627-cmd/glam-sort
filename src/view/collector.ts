import type { CgFxEvent, CgState } from '../core/cg-types';
import { COMBO_WINDOW } from '../core/engine';
import type { ItemKind } from '../core/types';
import { launchCard, reduced } from './flight';
import { itemName, itemSrc } from './season';

type Card = { uid: number; kind: ItemKind };
type Match = { cards: Card[]; index: number; at: number; events: CgFxEvent[]; combo: number; score: number };
const pending: Match[] = [];
const sources = new Map<number, DOMRect>();
/** When the card of a stage that just ended may open. */
let cardAt = 0;
let lost: readonly CgFxEvent[] = [];
let previousCombo = 0;
let previousExpiry = 0;
let previousBest = 0;
let previousScore = 0;

const pulses = new Map<HTMLElement, { cls: string; timer: number }>();
function endPulse(el: HTMLElement): void {
  const active = pulses.get(el);
  if (!active) return;
  window.clearTimeout(active.timer);
  el.classList.remove(active.cls);
  pulses.delete(el);
}
export function pulseEl(root: HTMLElement, selector: string, cls: string, ms: number): void {
  const el = root.querySelector<HTMLElement>(selector);
  if (!el || reduced()) return;
  endPulse(el);
  el.getBoundingClientRect();
  el.classList.add(cls);
  pulses.set(el, { cls, timer: window.setTimeout(() => endPulse(el), ms) });
}
export function resetCollector(root: HTMLElement): void {
  for (const el of pulses.keys()) endPulse(el);
  pending.length = 0;
  cardAt = 0;
  lost = [];
  sources.clear();
  root
    .querySelector('.cg-tray-slots')
    ?.getAnimations({ subtree: true })
    .forEach((a) => a.cancel());
  root.querySelectorAll('[data-card]').forEach((el) => el.remove());
}

function incoming(before: CgState, events: readonly CgFxEvent[]): Card[] {
  const cards: Card[] = [...before.tray];
  for (const e of events) {
    if (e.kind !== 'fly') continue;
    const rect = document.querySelector(`[data-tile="${e.fromUid}"] .cg-tile-face`)?.getBoundingClientRect();
    if (rect) sources.set(e.fromUid, rect);
    cards.splice(e.toSlot, 0, { uid: e.fromUid, kind: e.item });
  }

  return cards;
}
// The seventh tile lands first. Only then does the losing card open, with its sound.
function holdLoss(events: readonly CgFxEvent[]): readonly CgFxEvent[] {
  const fail = events.filter((e) => e.kind === 'fail');
  if (fail.length === 0) return events;
  lost = fail;
  cardAt = performance.now() + 450;
  return events.filter((e) => e.kind !== 'fail');
}
export function prepareCollector(before: CgState, after: CgState, all: readonly CgFxEvent[]): readonly CgFxEvent[] {
  const events = holdLoss(all);
  if (reduced()) return events;
  const cards = incoming(before, events);
  const pop = events.find((e) => e.kind === 'pop');
  if (!pop) return events;
  if (pending.length === 0) {
    previousCombo = before.combo;
    previousExpiry = performance.now() + before.comboLeft * 1000;
    previousBest = before.save.bestScore;
    previousScore = before.score;
  }
  const index = pop.slots[0] ?? 0;
  const at = performance.now() + 415;
  const delayed = events.filter((e) => ['pop', 'milestone', 'newBest', 'waveClear'].includes(e.kind));
  pending.push({
    cards: cards.slice(index, index + 3),
    index,
    at,
    events: delayed,
    combo: after.combo,
    score: after.score,
  });
  if (after.modal.kind === 'clear') cardAt = at + 140;
  return events.filter((e) => !delayed.includes(e));
}

function impact(m: Match, emit: (events: readonly CgFxEvent[]) => void): void {
  const mid = document.querySelector(`[data-card="${m.cards[1]?.uid ?? -1}"]`);
  mid?.setAttribute('data-impact', '');
  emit(m.events);
  mid?.removeAttribute('data-impact');
}
export function advanceCollector(now: number, emit: (events: readonly CgFxEvent[]) => void): boolean {
  let dirty = false;
  while (pending[0] && now >= pending[0].at) {
    const m = pending.shift();
    if (!m) break;
    previousCombo = m.combo;
    previousExpiry = m.at - 415 + COMBO_WINDOW * 1000;
    previousBest = Math.max(previousBest, m.score);
    previousScore = m.score;
    impact(m, emit);
    dirty = true;
  }
  if (cardAt > 0 && now >= cardAt) {
    cardAt = 0;
    emit(lost);
    lost = [];
    dirty = true;
  }
  return dirty;
}

/** A stage has just ended and its card is on the way. A tab tapped now would throw the card away. */
export const cardComing = (): boolean => cardAt > 0;
export function displayedState(s: CgState): CgState {
  if (pending.length + cardAt === 0) return s;
  const first = pending[0];
  const combo = first ? previousCombo : s.combo;
  const comboLeft = first ? Math.max(0, (previousExpiry - performance.now()) / 1000) : s.comboLeft;
  return {
    ...s,
    combo: comboLeft > 0 ? combo : 0,
    comboLeft,
    save: first ? { ...s.save, bestScore: previousBest } : s.save,
    score: first ? previousScore : s.score,
    modal: cardAt > 0 ? { kind: 'none' } : s.modal,
  };
}

function projected(s: CgState): Card[] {
  const cards: Card[] = [...s.tray];
  for (const m of [...pending].reverse()) cards.splice(m.index, 0, ...m.cards);
  return cards;
}

function makeCard(row: HTMLElement, card: Card): HTMLElement {
  const el = document.createElement('div');
  el.dataset['card'] = String(card.uid);
  el.innerHTML = `<div class="cg-enamel"><img draggable="false" src="${itemSrc(card.kind)}" alt="${itemName(card.kind)}"></div>`;
  return row.appendChild(el);
}

function merge(row: HTMLElement, m: Match): void {
  const mid = m.cards[1];
  if (!mid) return;
  const target = row.querySelector<HTMLElement>(`[data-card="${mid.uid}"]`);
  if (!target || target.dataset['merging'] === row.dataset['spacing']) return;
  target.dataset['merging'] = row.dataset['spacing'];
  for (const card of m.cards) {
    const el = row.querySelector<HTMLElement>(`[data-card="${card.uid}"]`);
    if (!el) continue;
    const dx = target.offsetLeft - el.offsetLeft;
    el.style.zIndex = '5';
    el.getAnimations()
      .filter((a) => a.id === 'merge')
      .forEach((a) => a.cancel());
    el.animate(
      [
        { transform: 'none' },
        { transform: `translateX(${dx * 0.1}px) rotate(${Math.sign(dx) * 9}deg) scale(1.06)`, offset: 0.28 },
        { transform: `translateX(${dx}px) scale(.89)`, offset: 125 / 165 },
        { transform: `translateX(${dx}px) scale(.89)` },
      ],
      { duration: 165, delay: m.at - performance.now() - 165, fill: 'forwards', id: 'merge' },
    );
  }
}

function slide(el: HTMLElement, from: number, delay: number): void {
  const dx = from - el.getBoundingClientRect().left;
  if (Math.abs(dx) < 0.5 || reduced()) return;
  el.animate([{ translate: `${dx}px 0` }, { translate: '0px 0' }], {
    duration: 140,
    delay,
    easing: 'cubic-bezier(.2,.85,.3,1)',
    fill: 'backwards',
    id: 'slide',
  });
}

function position(row: HTMLElement, cards: Card[], pairs: ReadonlySet<ItemKind>): void {
  const old = new Map<number, HTMLElement>();
  const left = new Map<number, number>();
  for (const el of row.querySelectorAll<HTMLElement>('[data-card]')) {
    const uid = Number(el.dataset['card']);
    if (!cards.some((c) => c.uid === uid)) {
      el.remove();
      continue;
    }
    old.set(uid, el);
    left.set(uid, el.getBoundingClientRect().left);
  }
  const moved: HTMLElement[] = [];
  const nodes = cards.map((card, i) => {
    const el = old.get(card.uid) ?? makeCard(row, card);
    el.className = 'cg-collector' + (pairs.has(card.kind) ? ' pair-ready' : '');
    // Fan transient overflow inside the seven wells, including multi-pull Magnets.
    const x = (i * 6) / Math.max(6, cards.length - 1);
    const key = String(x);
    if (el.dataset['x'] !== key) {
      el.dataset['x'] = key;
      el.getAnimations()
        .filter((a) => a.id === 'slide')
        .forEach((a) => a.cancel());
      el.style.left = `calc(${(100 * x) / 6}% - var(--slot) * ${x / 6})`;
      if (old.has(card.uid)) moved.push(el);
    }
    return el;
  });
  moved.forEach((el, i) => slide(el, left.get(Number(el.dataset['card'])) ?? 0, i * 12));
  nodes.forEach((el) => {
    const uid = Number(el.dataset['card']);
    const rect = sources.get(uid);
    if (rect) launchCard(el, rect, row.querySelector(`[data-tray="${Math.round(Number(el.dataset['x']))}"]`));
    sources.delete(uid);
  });
  row.dataset['spacing'] = String(Math.max(7, cards.length));
  for (const m of pending) merge(row, m);
}

const ready = (s: CgState): boolean => s.idleSec >= 1.2 && s.modal.kind === 'none' && s.tab === 'play';
export function patchCgTray(root: HTMLElement, s: CgState, pairs: ReadonlySet<ItemKind>): void {
  const wrap = root.querySelector<HTMLElement>('[data-tray-wrap]');
  const row = wrap?.querySelector<HTMLElement>('.cg-tray-slots');
  if (!wrap || !row) return;
  const danger = s.tray.length === 6;
  wrap.classList.toggle('danger', danger);
  wrap.classList.toggle('warm', s.tray.length === 5);
  const pill = wrap.querySelector<HTMLElement>('[data-danger-pill]');
  if (pill) pill.hidden = !danger;
  const escape = root.querySelector('.cg-tile.pair-glow:enabled');
  const nudge = danger && !escape && ready(s);
  root.querySelector('.cg-boost-row')?.classList.toggle('nudge', nudge);
  position(row, projected(s), pairs);
}
