import { caseById, CASES, zonesFor } from '../content/cases';
import { dailyPlan } from '../core/daily';
import { goalTarget } from '../core/lab';
import type * as T from '../core/types';
import { esc, polaroidStyle } from './fx';

const SKILLS: readonly [T.SkillId, string, string][] = [
  ['loupe', 'Loupe', '2.5×'],
  ['uv', 'UV Lamp', 'UV'],
  ['hound', 'Biscuit', 'Sniff'],
  ['flash', 'Flash', 'Freeze'],
];
const ic = (d: string): string => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const V = ic('<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 010 7"/>');
const M = ic('<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/>');
const P = ic('<path d="M8 5v14M16 5v14"/>');
const LK = ic('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>');
const LP = ic('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>');
const BADGE: Readonly<Record<T.Need, string>> = {
  eye: '',
  loupe: ` <i class="need">${LP}</i>`,
  uv: ' <i class="need uv">UV</i>',
};
const starsHtml = (n: T.Stars | 0): string => '★'.repeat(n) + '☆'.repeat(3 - n);
export const fmtClock = (s: number): string =>
  `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s)) % 60).padStart(2, '0')}`;
const topBar = (t: string, r: string, m: boolean): string =>
  `<header class="top-bar"><div class="top-title">${esc(t)}</div><div class="top-meta">${r}</div><div class="top-acts"><button class="icon-btn" data-act="mute" aria-label="Mute">${m ? M : V}</button><button class="icon-btn" data-act="pause" aria-label="Pause">${P}</button></div></header>`;
const skillBar = (s: T.AppState, mode: 'hunt' | 'lab', active: T.SkillId | 'off' | null): string =>
  `<div class="skill-bar">${SKILLS.map(([id, name, tag]) => `<button class="skill-btn${active === id ? ' on' : ''}" data-act="skill" data-arg="${id}"><b>${name}</b><span>${mode === 'hunt' && (id === 'loupe' || id === 'uv') ? tag : String(s.save.charges[id])}</span></button>`).join('')}</div>`;
function huntTip(h: T.HuntState, zones: readonly T.ClueZone[]): string {
  if (h.light === 'blacklight' && h.lens.kind !== 'uv')
    return 'Tap UV Lamp and sweep over the scene to reveal glowing clues';
  if (h.lens.kind !== 'off') return 'Move the lens over a clue, then tap inside the circle';
  const left = h.targets.filter((id) => !h.found.includes(id));
  const onlyLoupe = left.length > 0 && left.every((id) => zones.find((z) => z.id === id)?.need === 'loupe');
  return onlyLoupe
    ? 'Only tiny clues left — tap Loupe (2.5×) to inspect closely'
    : 'Drag to pan · Pinch to zoom · Tap any clue below';
}
export function renderHuntHud(s: T.AppState, run: T.Run, h: T.HuntState, muted: boolean): string {
  const [spec, zones] = [caseById(run.caseId), zonesFor(run.caseId)];
  const tray = h.targets
    .map((id) => {
      const z = zones.find((x) => x.id === id);
      if (!z) return '';
      const done = h.found.includes(id);
      const th = done ? `<span class="slot-thumb" style="${polaroidStyle(run.caseId, z, 36)}"></span>` : '';
      return `<div class="clue-pill${done ? ' done' : ''}" data-slot="${z.id}">${th}<span>${esc(z.label)}${BADGE[z.need]}</span></div>`;
    })
    .join('');
  return `${topBar(spec.title, `<span>${h.light === 'blacklight' ? 'BLACKLIGHT HUNT' : 'CRIME SCENE'} · ${h.found.length}/${h.targets.length}</span><span class="clock">${fmtClock(h.clock)} / ${fmtClock(spec.par)}</span>`, muted)}<footer class="bottom-dock"><div class="tip-bar">${huntTip(h, zones)}</div><div class="clue-tray">${tray}</div>${skillBar(s, 'hunt', h.lens.kind)}</footer>`;
}
export function renderLabHud(s: T.AppState, run: T.Run, lab: T.LabState, muted: boolean): string {
  const [spec, b] = [caseById(run.caseId), caseById(run.caseId).beats[run.beat]];
  const lbl = b?.kind === 'lab' && b.goal.kind === 'unlock' ? 'Break Locks' : 'Collect Evidence';
  const tip =
    lab.armed !== null
      ? `Skill armed (${lab.armed.toUpperCase()}) — tap any board tile!`
      : 'Swap adjacent tiles to match 3+ · Tap skills for combos';
  return `${topBar(spec.title, `<span>FORENSIC LAB · ${lbl} ${lab.got}/${b?.kind === 'lab' ? goalTarget(b.goal) : 0}</span><span class="clock">${lab.movesLeft} moves</span>`, muted)}<footer class="bottom-dock"><div class="tip-bar">${tip}</div>${skillBar(s, 'lab', lab.armed)}</footer>`;
}
export const renderTopOnly = (run: T.Run, label: string, muted: boolean): string =>
  topBar(caseById(run.caseId).title, `<span>${esc(label)}</span>`, muted);
export function renderColdOpen(caseId: T.CaseId, panel: 0 | 1 | 2): string {
  const spec = caseById(caseId);
  const p = spec.panels[panel];
  const [fx, fy] = [(p.focus.x * 100).toFixed(1), (p.focus.y * 100).toFixed(1)];
  const names =
    panel === 1
      ? `<div class="lineup-names">${spec.suspects.map((s) => `<div><b>${esc(s.name)}</b><span>${esc(s.role)}</span></div>`).join('')}</div>`
      : '';
  return `<section class="cold-open${([' flash', '', ' dive'] as const)[panel]}" style="--fx:${fx}%;--fy:${fy}%" data-act="coldNext"><div class="cold-bg" style="background-image:url('./cases/${caseId}/open-${panel + 1}.webp');transform-origin:${fx}% ${fy}%"></div><div class="cold-shade"></div>${names}<div class="cold-cap"><small>${esc(spec.place)} · Tap to continue</small><p>${esc(p.caption)}</p></div><button class="skip-btn" data-act="coldSkip">Skip ▸▸</button></section>`;
}

function caseBadge(isSolved: boolean, isNext: boolean, anySolved: boolean): string {
  if (isNext) return `<i class="cc-badge next">${anySolved ? 'NEXT UP' : 'START HERE'}</i>`;
  return isSolved ? `<i class="cc-badge done">SOLVED</i>` : `<i class="cc-badge lock">${LK} LOCKED</i>`;
}
const isUnlocked = (i: number, s: T.AppState): boolean =>
  i === 0 || s.save.solved[CASES[i - 1]?.id ?? 'manor'] !== undefined;
function caseCard(c: (typeof CASES)[number], i: number, s: T.AppState, nextId: T.CaseId): string {
  const [open, rec] = [isUnlocked(i, s), s.save.solved[c.id]];
  const [done, isNext] = [rec !== undefined, open && c.id === nextId && rec === undefined];
  const badge = caseBadge(done, isNext, Object.keys(s.save.solved).length > 0);
  const [cls, attr, sub] = open
    ? [`case-card${isNext ? ' next' : ''}`, `data-act="startCase" data-arg="${c.id}"`, c.place]
    : ['case-card locked', 'disabled', `Solve Case ${i} to unlock`];
  return `<button class="${cls}" ${attr} style="background-image:url('./cases/${c.id}/open-1.webp')"><div class="cc-shade"></div><div class="cc-top"><span>CASE ${i + 1} ${badge}</span><span>${starsHtml(rec?.stars ?? 0)}</span></div><div class="cc-bot"><h3>${esc(c.title)}</h3><p>${esc(sub)}</p></div></button>`;
}
function titleCta(
  solved: readonly T.CaseId[],
  ready: readonly T.CaseId[],
  nextId: T.CaseId,
  dailyId: T.CaseId,
): string {
  if (solved.length === ready.length)
    return `<button class="btn gold cta" data-act="startDaily" data-arg="${dailyId}">Play Today’s Daily Remix ▸</button>`;
  const verb = solved.length === 0 ? 'Start Case 1' : `Continue Case ${CASES.findIndex((c) => c.id === nextId) + 1}`;
  return `<button class="btn gold cta" data-act="startCase" data-arg="${nextId}">${verb} · ${esc(caseById(nextId).title)} ▸</button>`;
}
export function renderTitle(s: T.AppState, day: string, ready: readonly T.CaseId[], muted: boolean): string {
  const solved = ready.filter((id) => s.save.solved[id] !== undefined);
  const nextId: T.CaseId = ready.find((id) => s.save.solved[id] === undefined) ?? 'manor';
  const plan = dailyPlan(day, solved.length > 0 ? solved : ['manor']);
  const dailyBtn =
    s.save.solved.manor !== undefined
      ? `<button class="daily-pill" data-act="startDaily" data-arg="${plan.caseId}">DAILY REMIX · ${plan.remix.toUpperCase()} · Streak ${s.save.daily?.streak ?? 0}</button>`
      : `<div class="daily-pill dim">Solve Case 1 to unlock Daily Remix</div>`;
  const cards = CASES.map((c, i) => caseCard(c, i, s, nextId)).join('');
  return `<section class="title-screen"><div class="title-bg" style="background-image:url('./cases/manor/plate.webp')"></div><div class="title-shade"></div><div class="title-inner"><div class="title-head"><div><span class="eyebrow">DETECTIVE PIP PEPPERCORN &amp; AGENT BISCUIT</span><h1>BUSTED!</h1><p class="sub">Glam Whodunnit Mysteries · Solve each case to unlock the next</p></div><button class="icon-btn" data-act="mute" aria-label="Mute">${muted ? M : V}</button></div><div class="guide-strip"><span><b>1</b> Hunt Clues</span><span><b>2</b> Candy Lab</span><span><b>3</b> UV Party Scan</span><span><b>4</b> Expose Culprit!</span></div><div class="case-grid">${cards}</div><div class="title-foot">${titleCta(solved, ready, nextId, plan.caseId)}${dailyBtn}</div></div></section>`;
}

export function renderAccuse(run: T.Run, focus: T.SuspectIx | null): string {
  const [spec, pos] = [caseById(run.caseId), ['0%', '33.33%', '66.67%', '100%'] as const];
  const cards = spec.suspects
    .map((su, ix) => {
      const sel = focus === ix;
      const tr = run.traits
        .map(
          (t) =>
            `<span class="trait ${su.has.includes(t) ? 'yes' : 'no'}">${su.has.includes(t) ? '✓' : '✕'} ${esc(t)}</span>`,
        )
        .join('');
      const btn = sel
        ? `<button class="btn red" data-act="confirmAccuse" data-arg="${ix}">ACCUSE ${esc(su.name.toUpperCase())}!</button>`
        : `<button class="btn" data-act="focusAccuse" data-arg="${ix}">Inspect Suspect</button>`;
      return `<article class="sus-card${sel ? ' sel' : ''}"><div class="sus-pic" style="background-image:url('./cases/${run.caseId}/open-2.webp');background-position-x:${pos[ix] ?? '0%'}"></div><h4>${esc(su.name)}</h4><small>${esc(su.role)}</small><p class="alibi">"${esc(su.alibi)}"</p><div class="trait-list">${tr}</div>${btn}</article>`;
    })
    .join('');
  return `<section class="modal-screen"><div class="deduce-box"><h2>WHO DUNNIT?</h2><p class="deduce-sub">Match all 3 green ✓ clues — ${run.traits.map((t) => `<b>${esc(t)}</b>`).join(' · ')}</p><div class="sus-grid">${cards}</div></div></section>`;
}

const CONFETTI = Array.from(
  { length: 16 },
  (_, i) =>
    `<i style="left:${(i * 6.3 + 2).toFixed(1)}%;background:${['#ff4d7d', '#ffd166', '#2ee6d6', '#c77dff'][i % 4] ?? '#ffd166'};animation-delay:${((i % 5) * 0.35).toFixed(2)}s"></i>`,
).join('');
export function renderResult(s: Extract<T.AppState['screen'], { kind: 'result' }>, showReward: boolean): string {
  const spec = caseById(s.caseId);
  const rw =
    showReward && !s.rewardUsed
      ? `<button class="btn" data-act="reward" data-arg="charges">Watch Ad · +1 All Skills</button>`
      : '';
  return `<section class="modal-screen"><div class="confetti-box">${CONFETTI}</div><div class="result-card"><div class="stamp">BUSTED!</div><h2>${esc(spec.title)}</h2><div class="big-stars">${starsHtml(s.stars)}</div><p class="reveal-line">${esc(spec.reveal)}</p><div class="btn-row">${rw}<button class="btn gold" data-act="nextCase">Next Case</button><button class="btn" data-act="toTitle">Case Files</button></div></div></section>`;
}
export const renderPause = (muted: boolean): string =>
  `<section class="modal-screen"><div class="small-card"><h2>CASE PAUSED</h2><div class="btn-col"><button class="btn gold" data-act="resume">Resume</button><button class="btn" data-act="mute">${muted ? 'Unmute Audio' : 'Mute Audio'}</button><button class="btn" data-act="toTitle">Back to Case Files</button></div></div></section>`;
export const renderLabFailed = (showReward: boolean): string =>
  `<section class="modal-screen"><div class="small-card"><h2>OUT OF MOVES</h2><p class="reveal-line">Reset the forensic tray for free, or call in extra lab time.</p><div class="btn-col">${showReward ? `<button class="btn gold" data-act="reward" data-arg="moves">Watch Ad · +5 Moves</button>` : ''}<button class="btn" data-act="retryLab">Retry Free</button></div></div></section>`;
