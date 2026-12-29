import { reduced } from './flight';
import { playStar } from './sound';

/** The stars land one by one, each on its own note. */
const landsAt = (index: number): number => 620 + 280 * index;

function stamp(star: HTMLElement, bank: HTMLElement, index: number): void {
  const delay = landsAt(index) - 118;
  const start = star.getBoundingClientRect();
  const end = bank.getBoundingClientRect();
  const dx = end.left + end.width / 2 - start.left - start.width / 2;
  const dy = end.top + end.height / 2 - start.top - start.height / 2;
  star.animate(
    [
      { transform: 'scale(1.8)', opacity: 0 },
      { transform: 'scale(.82)', opacity: 1, offset: 0.56 },
      { transform: 'scale(1.09)' },
      { transform: 'none' },
    ],
    { delay, duration: 210, fill: 'backwards' },
  );
  const copy = document.createElement('i');
  copy.className = 'flying-star';
  star.appendChild(copy);
  copy.animate(
    [
      { transform: 'scale(.72)', opacity: 1 },
      { transform: `translate(${dx * 0.65 + 38}px,${dy * 0.25}px) scale(.62) rotate(95deg)`, opacity: 1 },
      { transform: `translate(${dx}px,${dy}px) scale(.18) rotate(210deg)`, opacity: 0 },
    ],
    { duration: 460, delay: delay + 410, fill: 'forwards' },
  );
  bank.animate([{ color: '#ed7b16', textShadow: '0 0 12px #ffbc36' }, { color: '#742344' }], {
    duration: 230,
    delay: delay + 845,
  });
}

export function celebrate(layer: HTMLElement, pts: number): void {
  layer.querySelectorAll('.cg-st.lit').forEach((_, i) => playStar(i, landsAt(i) / 1000));
  const score = layer.querySelector('.win-score');
  const bank = layer.querySelector<HTMLElement>('[data-bank]');
  if (!score || !bank || reduced()) return;
  const start = performance.now();
  const count = (now: number): void => {
    if (!score.isConnected) return;
    const t = Math.min(1, Math.max(0, (now - start) / 780));
    score.textContent = '+' + Math.round(pts * (1 - (1 - t) ** 3)).toLocaleString();
    if (t < 1) requestAnimationFrame(count);
  };
  count(start);
  layer.querySelectorAll<HTMLElement>('.cg-st.lit').forEach((star, i) => stamp(star, bank, i));
}
