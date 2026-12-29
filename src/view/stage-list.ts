/** Scrolls the stage list to the stage being played, and never leaves the daily card above it cut in half. */
export function showCurrentStage(sub: HTMLElement): void {
  const map = sub.querySelector('.cg-map-view');
  const card = sub.querySelector('.cg-stage-card.current');
  const daily = sub.querySelector('.cg-daily-banner');
  if (!map || !card || !daily) return;
  const view = map.getBoundingClientRect();
  if (card.getBoundingClientRect().bottom <= view.bottom) return;
  card.scrollIntoView({ block: 'center' });
  map.scrollTop += Math.max(0, daily.getBoundingClientRect().bottom - view.top);
}
