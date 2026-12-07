import { CASES, getCaseById } from '../content/cases';
import type { CaseDef, DailyChallengeState, Difficulty, SkillId, SuspectDef } from '../content/types';
import { AssetStore } from '../engine/assets';
import { DioramaCamera } from '../engine/camera';
import { computeSpriteScreenTransform, toScreen, WORLD_H, WORLD_W } from '../engine/projection';
import { DioramaRenderer, type RenderFXState } from '../engine/render/dioramaRenderer';
import { hitTestScene, type InteractiveEntity } from '../scene/hitTest';
import type { PlatformSDK } from '../platform/sdk';
import { getDpBalance, getGusCount, getTotalStars, type SaveManager } from './save';
import { DIFFICULTIES, getRankForClout } from './difficulties';
import { SKILL_MAP, SKILLS } from './skills';
import { generateDailyChallenge, getUtcDateString } from './daily';
import type { AudioEngine } from '../audio/engine';

type OverlayKind = 'none' | 'board' | 'hq' | 'skills' | 'pause' | 'locker' | 'results' | 'failed';

export interface ActiveCaseSession {
  caseDef: CaseDef;
  difficulty: Difficulty;
  daily?: DailyChallengeState;
  entities: InteractiveEntity[];
  foundClueIds: Set<string>;
  clearedShortIds: Set<string>;
  pointedShortIds: Set<string>;
  interrogatedBonus: Set<string>;
  gagsTappedThisRun: Set<string>;
  gusFoundThisRun: boolean;
  gusUnlockedInCase6: boolean;

  elapsedS: number;
  timeLeftS: number | null;
  score: number;
  combo: number;
  comboTimer: number;
  misclicks: number;
  recentMisclickTimes: number[];
  firstMisclickForgiven: boolean;
  firstComboMissForgiven: boolean;
  usedRevealHint: boolean;
  usedOvertime: boolean;
  wrongAccusations: number;

  // Gadgets & skills
  uvActive: boolean;
  loupeActive: boolean;
  loupeToggleOn: boolean;
  freezeTimer: number;
  herringTimer: number;
  biscuitHint: { x: number; y: number; radius: number; timer: number } | null;
  dizzyTimer: number;
  charges: Record<'biscuit' | 'freeze' | 'herring' | 'hunch', number>;
  cooldowns: Record<'biscuit' | 'freeze' | 'herring', number>;
  usedRefillAd: boolean;
  usedRevealAd: boolean;
  usedDoubleAd: boolean;

  // Deduction & Collar
  selectedSuspectId: string | null;
  selectedHowId: string | null;
  selectedWhyId: string | null;
  activeInterrogateId: string | null;
  lastInterrogateText: string | null;
  eliminatedWrongChoices: Set<string>;
  collarMode: boolean;
  wrongEndingBanner: string | null;
  lastResults?: {
    stars: 1 | 2 | 3;
    dpEarned: number;
    starBonus: number;
    newRank?: string;
    endingText: string;
    postCredits?: string;
    gusAchievementUnlocked?: boolean;
  };
}

export class GameApp {
  private root: HTMLElement;
  public readonly sdk: PlatformSDK;
  public readonly save: SaveManager;
  public readonly audio: AudioEngine;
  public readonly assets = new AssetStore();
  public readonly camera = new DioramaCamera();
  public readonly renderer: DioramaRenderer;

  private stageWrap: HTMLDivElement;
  private hudTop!: HTMLDivElement;
  private hudBottom!: HTMLDivElement;
  private speechBanner!: HTMLDivElement;
  private collarBanner!: HTMLDivElement;
  private modalHost!: HTMLDivElement;
  private adCurtain!: HTMLDivElement;

  public session!: ActiveCaseSession;
  public overlay: OverlayKind = 'none';

  private rafId = 0;
  private lastFrameMs = 0;
  private totalTime = 0;
  private pointerX = 640;
  private pointerY = 360;
  private speechTimer = 0;

  // Pointer & touch gesture tracking
  private activePointers = new Map<number, { x: number; y: number }>();
  private pointerDownPos: { x: number; y: number; t: number; id: number } | null = null;
  private isDragging = false;
  private lastPanEndMs = 0;
  private lastTapMs = 0;
  private lastPinchDist = 0;
  private longPressTimer: number | null = null;
  private keysHeld = new Set<string>();

  // QA & Video Capture Mode flags
  public readonly qaMode: boolean;
  public readonly captureMode: boolean;
  private frozenTime: boolean;
  private showShadows = true;
  private debugOverlay = false;
  private customCursor: { x: number; y: number; clicking: boolean } | null = null;
  private audioUnlocked = false;
  private caseIntroDismissed = false;

  constructor(root: HTMLElement, sdk: PlatformSDK, save: SaveManager, audio: AudioEngine) {
    this.root = root;
    this.sdk = sdk;
    this.save = save;
    this.audio = audio;

    const params = new URLSearchParams(window.location.search);
    this.qaMode = params.get('qa') === '1' || import.meta.env.VITE_QA === '1';
    this.captureMode = params.get('capture') === '1';
    this.frozenTime = params.get('freeze') === '1' || this.captureMode;
    const forceC2d = params.get('renderer') === 'c2d';

    this.stageWrap = document.createElement('div');
    this.stageWrap.className = `stage-wrap${this.captureMode ? ' capture-mode' : ''}`;
    this.root.appendChild(this.stageWrap);

    this.renderer = new DioramaRenderer(this.stageWrap, forceC2d);
    if (this.qaMode || this.captureMode) {
      this.camera.forceZeroTilt = true;
    }
    this.camera.reducedMotion = save.state.settings.reducedMotion;

    this.buildDomChrome();
    this.bindInputs();

    if (this.qaMode || this.captureMode) {
      this.exposeQaApi();
    }
  }

  private buildDomChrome(): void {
    this.hudTop = document.createElement('div');
    this.hudTop.className = 'hud-top';
    this.root.appendChild(this.hudTop);

    this.speechBanner = document.createElement('div');
    this.speechBanner.className = 'speech-banner';
    this.root.appendChild(this.speechBanner);

    this.collarBanner = document.createElement('div');
    this.collarBanner.className = 'collar-banner';
    this.collarBanner.style.display = 'none';
    this.root.appendChild(this.collarBanner);

    this.hudBottom = document.createElement('div');
    this.hudBottom.className = 'hud-bottom';
    this.root.appendChild(this.hudBottom);

    this.modalHost = document.createElement('div');
    this.root.appendChild(this.modalHost);

    this.adCurtain = document.createElement('div');
    this.adCurtain.className = 'ad-curtain';
    this.adCurtain.style.display = 'none';
    this.adCurtain.innerHTML = '<div>Loading Sponsored Break…</div>';
    this.root.appendChild(this.adCurtain);
  }

  public async boot(): Promise<void> {
    this.handleResize();
    window.addEventListener('resize', () => this.handleResize());

    const params = new URLSearchParams(window.location.search);
    const startCaseId = params.get('case') || 'c01';
    const startDiff = (params.get('mode') as Difficulty) || (this.save.state.tutorial.done ? this.save.state.settings.difficulty : 'rookie');

    // Critical initial boot assets: shared cast + Case 1 only (keeps initial load < 2MB!)
    await Promise.all([
      this.assets.loadSprite('shared/pip_eureka.webp'),
      this.assets.loadSprite('shared/pip_shocked.webp'),
      this.assets.loadSprite('shared/pip_sheepish.webp'),
      this.assets.loadSprite('shared/biscuit_fainted.webp'),
      this.assets.loadSprite('shared/gus.webp'),
      this.audio.preloadCoreSfx(),
    ]);

    await this.loadCase(startCaseId, startDiff === 'daily' ? 'classic' : startDiff);
    this.sdk.loadingStop();
    this.sdk.gameplayStart();

    if (!this.frozenTime) {
      this.lastFrameMs = performance.now();
      this.loop(this.lastFrameMs);
    } else {
      this.renderFrame();
    }
  }

  public prefetchSecondaryAssets(): void {
    // Runs strictly AFTER first gameplayStart!
    const nextCase = CASES[Math.min(CASES.length - 1, this.session.caseDef.index)];
    if (nextCase && nextCase.id !== this.session.caseDef.id) {
      this.assets.loadPlate(nextCase.platePath);
    }
  }

  private handleResize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const isPortrait = h > w * 1.05;
    this.camera.resize(w, h, isPortrait);
  }

  public async loadCase(caseId: string, difficulty: Difficulty, daily?: DailyChallengeState): Promise<void> {
    const caseDef = getCaseById(caseId);
    this.overlay = 'none';
    this.modalHost.innerHTML = '';

    // Preload this case's plate, depth, items & actors
    const spriteKeys = new Set<string>();
    for (const s of caseDef.suspects) spriteKeys.add(s.placement.spriteKey);
    for (const c of caseDef.clues) spriteKeys.add(c.placement.spriteKey);
    for (const h of caseDef.redHerrings) spriteKeys.add(h.placement.spriteKey);
    for (const g of caseDef.wildGags) spriteKeys.add(g.placement.spriteKey);
    if (caseDef.gusSpot) spriteKeys.add(caseDef.gusSpot.placement.spriteKey);

    await Promise.all([
      this.assets.loadPlate(caseDef.platePath),
      caseDef.depthPath ? this.assets.loadPlate(caseDef.depthPath) : Promise.resolve(null),
      ...Array.from(spriteKeys).map((k) => this.assets.loadSprite(k)),
    ]);

    // Build interactive entities with true natural aspect ratio from loaded sprites!
    const makeEntity = (
      kind: InteractiveEntity['kind'],
      id: string,
      name: string,
      pl: { spriteKey: string; x: number; y: number; scale: number; depth: number; rotation?: number; flipX?: boolean },
      extra: Partial<InteractiveEntity> = {}
    ): InteractiveEntity => {
      const spr = this.assets.getSprite(pl.spriteKey);
      const ratio = spr && spr.h > 0 ? spr.w / spr.h : 1;
      const worldH = pl.scale;
      const worldW = Math.round(worldH * ratio);
      const override = daily?.slotOverrides[id];
      return {
        id,
        kind,
        name,
        spriteKey: pl.spriteKey,
        x: override ? override.x : pl.x,
        y: override ? override.y : pl.y,
        worldW,
        worldH,
        depth: pl.depth,
        rot: pl.rotation ?? 0,
        flipX: Boolean(pl.flipX),
        found: false,
        scaleMul: 1,
        wobblePhase: 0,
        wobbleAmp: 0,
        gagAnimTimer: 0,
        ...extra,
      };
    };

    const entities: InteractiveEntity[] = [];
    for (const s of caseDef.suspects) {
      const hidden = Boolean(s.hiddenUntilClues?.length);
      entities.push(makeEntity('suspect', s.id, s.name, s.placement, { hidden }));
    }
    for (const g of caseDef.wildGags) {
      entities.push(makeEntity('gag', g.id, g.name, g.placement, { gagAnimKind: g.animKind }));
    }
    for (const h of caseDef.redHerrings) {
      entities.push(makeEntity('decoy', h.id, h.name, h.placement));
    }
    for (const c of caseDef.clues) {
      entities.push(makeEntity('clue', c.id, c.name, c.placement, { tool: c.tool }));
    }
    if (caseDef.gusSpot) {
      entities.push(makeEntity('gus', caseDef.gusSpot.id, 'Gus the Pigeon', caseDef.gusSpot.placement));
    }

    const skills = this.save.state.skills;
    const tierCharge = (id: 'biscuit' | 'freeze' | 'herring' | 'hunch') => {
      const t = skills[id] ?? 0;
      if (t <= 0) return 0;
      return SKILL_MAP[id].tiers[t - 1].charges ?? 1;
    };

    const timeLimit = caseDef.timeLimitS[difficulty] ?? null;

    this.session = {
      caseDef,
      difficulty,
      daily,
      entities,
      foundClueIds: new Set(),
      clearedShortIds: new Set(),
      pointedShortIds: new Set(),
      interrogatedBonus: new Set(),
      gagsTappedThisRun: new Set(),
      gusFoundThisRun: false,
      gusUnlockedInCase6: false,
      elapsedS: 0,
      timeLeftS: timeLimit,
      score: 100 + caseDef.index * 20,
      combo: 0,
      comboTimer: 0,
      misclicks: 0,
      recentMisclickTimes: [],
      firstMisclickForgiven: false,
      firstComboMissForgiven: false,
      usedRevealHint: false,
      usedOvertime: false,
      wrongAccusations: 0,
      uvActive: false,
      loupeActive: false,
      loupeToggleOn: false,
      freezeTimer: 0,
      herringTimer: 0,
      biscuitHint: null,
      dizzyTimer: 0,
      charges: {
        biscuit: Math.max(1, tierCharge('biscuit')),
        freeze: tierCharge('freeze'),
        herring: tierCharge('herring'),
        hunch: tierCharge('hunch'),
      },
      cooldowns: { biscuit: 0, freeze: 0, herring: 0 },
      usedRefillAd: false,
      usedRevealAd: false,
      usedDoubleAd: false,
      selectedSuspectId: null,
      selectedHowId: null,
      selectedWhyId: null,
      activeInterrogateId: null,
      lastInterrogateText: null,
      eliminatedWrongChoices: new Set(),
      collarMode: false,
      wrongEndingBanner: null,
    };

    this.camera.mirrorX = daily?.modifier === 'mirror_mix';
    this.camera.resetForCase(!this.qaMode && !this.captureMode);
    this.caseIntroDismissed = false;
    this.collarBanner.style.display = 'none';

    if (this.audioUnlocked) {
      this.audio.setAmbience(caseDef.ambienceSlot);
      this.audio.setMusicIntensity(0, 0, false);
      this.audio.setMusicMuffled(false);
      this.audio.setMusicFreezeRate(false);
    }

    const introMsg = daily
      ? `DAILY CHAOS (${daily.modifierName}): ${daily.modifierDesc}`
      : caseDef.index === 1 && !this.save.state.tutorial.done
        ? 'Case #1: Tap the glowing Collar Clasp on the velvet cushion to start!'
        : `Case #${caseDef.index}: ${caseDef.hook}`;
    this.showSpeech(introMsg, 6.0);

    this.renderHud();
    this.renderFrame();
  }

  private ensureAudioStarted(): void {
    if (this.audioUnlocked) return;
    this.audioUnlocked = true;
    this.audio.unlock();
    this.audio.startAdaptiveMusic();
    this.audio.setAmbience(this.session.caseDef.ambienceSlot);
  }

  private bindInputs(): void {
    const wrap = this.stageWrap;

    wrap.addEventListener('contextmenu', (e) => e.preventDefault());

    wrap.addEventListener('pointerdown', (e) => {
      if (this.overlay !== 'none') return;
      this.ensureAudioStarted();
      this.camera.skipIntro();
      wrap.setPointerCapture(e.pointerId);
      const rect = wrap.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      this.pointerX = sx;
      this.pointerY = sy;

      // Right mouse button = Hold Nosy Lens loupe
      if (e.button === 2) {
        this.setLoupeActive(true);
        return;
      }

      this.activePointers.set(e.pointerId, { x: sx, y: sy });

      if (this.activePointers.size === 1) {
        this.pointerDownPos = { x: sx, y: sy, t: performance.now(), id: e.pointerId };
        this.isDragging = false;
        if (e.pointerType === 'touch') {
          this.longPressTimer = window.setTimeout(() => {
            if (!this.isDragging && this.activePointers.size === 1) {
              this.setLoupeActive(true);
            }
          }, 340);
        }
      } else if (this.activePointers.size === 2) {
        this.clearLongPress();
        const pts = Array.from(this.activePointers.values());
        this.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      }
    });

    wrap.addEventListener('pointermove', (e) => {
      const rect = wrap.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      this.pointerX = sx;
      this.pointerY = sy;

      this.camera.setPointerNormalized(
        (sx - rect.width * 0.5) / Math.max(1, rect.width * 0.5),
        (sy - rect.height * 0.5) / Math.max(1, rect.height * 0.5)
      );

      if (!this.activePointers.has(e.pointerId)) return;
      const prev = this.activePointers.get(e.pointerId)!;
      const dx = sx - prev.x;
      const dy = sy - prev.y;
      this.activePointers.set(e.pointerId, { x: sx, y: sy });

      if (this.activePointers.size === 2) {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;
        if (this.lastPinchDist > 8) {
          this.camera.zoomAtScreen(dist / this.lastPinchDist, midX, midY);
        }
        this.lastPinchDist = dist;
        this.isDragging = true;
        this.lastPanEndMs = performance.now();
        return;
      }

      if (this.pointerDownPos && this.pointerDownPos.id === e.pointerId) {
        const totalMove = Math.hypot(sx - this.pointerDownPos.x, sy - this.pointerDownPos.y);
        const dragThresh = e.pointerType === 'touch' ? 14 : 9;
        if (totalMove > dragThresh) {
          this.isDragging = true;
          this.clearLongPress();
          wrap.classList.add('dragging');
        }
        if (this.isDragging && !this.session.loupeActive) {
          this.camera.panByScreenDelta(dx, dy);
          this.camera.setPanVelocity(dx * 55, dy * 55);
        }
      }
    });

    const onPointerEnd = (e: PointerEvent) => {
      this.clearLongPress();
      const rect = wrap.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      if (e.button === 2) {
        if (!this.session.loupeToggleOn) this.setLoupeActive(false);
        return;
      }

      const wasLoupeTouch = e.pointerType === 'touch' && this.session.loupeActive && !this.session.loupeToggleOn;
      this.activePointers.delete(e.pointerId);
      wrap.classList.remove('dragging');

      if (wasLoupeTouch) {
        // Release over magnified clue selects it cleanly!
        this.handleSceneTap(sx, Math.max(40, sy - 95), true);
        this.setLoupeActive(false);
        this.pointerDownPos = null;
        return;
      }

      if (this.isDragging) {
        this.lastPanEndMs = performance.now();
        this.pointerDownPos = null;
        this.isDragging = false;
        return;
      }

      if (this.pointerDownPos && this.pointerDownPos.id === e.pointerId) {
        const dtMs = performance.now() - this.pointerDownPos.t;
        const move = Math.hypot(sx - this.pointerDownPos.x, sy - this.pointerDownPos.y);
        const now = performance.now();
        if (dtMs < 350 && move < (e.pointerType === 'touch' ? 16 : 11) && now - this.lastPanEndMs > 180) {
          this.handleSceneTap(sx, sy, e.pointerType === 'touch');
          this.lastTapMs = now;
        }
      }
      this.pointerDownPos = null;
    };

    wrap.addEventListener('pointerup', onPointerEnd);
    wrap.addEventListener('pointercancel', onPointerEnd);

    wrap.addEventListener(
      'wheel',
      (e) => {
        if (this.overlay !== 'none') return;
        e.preventDefault();
        const rect = wrap.getBoundingClientRect();
        const factor = e.deltaY < 0 ? 1.14 : 1 / 1.14;
        this.camera.zoomAtScreen(factor, e.clientX - rect.left, e.clientY - rect.top);
      },
      { passive: false }
    );

    // Physical key codes (AZERTY compatible, zero Esc / Ctrl+W capture per CrazyGames rules!)
    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      this.keysHeld.add(e.code);

      if (e.repeat) return;
      if (e.code === 'KeyP') {
        if (this.overlay === 'pause') this.closeOverlay();
        else if (this.overlay === 'none') this.openOverlay('pause');
        return;
      }
      if (e.code === 'KeyC') {
        if (this.overlay === 'board') this.closeOverlay();
        else if (this.overlay === 'none') this.openOverlay('board');
        return;
      }
      if (e.code === 'KeyH' && this.overlay === 'board') {
        this.useHunchSkill();
        return;
      }
      if (this.overlay !== 'none') return;

      if (e.code === 'Space') {
        if (this.save.state.settings.loupeMode === 'toggle') {
          this.session.loupeToggleOn = !this.session.loupeToggleOn;
          this.setLoupeActive(this.session.loupeToggleOn);
        } else {
          this.setLoupeActive(true);
        }
      } else if (e.code === 'KeyU') {
        this.toggleUv();
      } else if (e.code === 'KeyB') {
        this.triggerBiscuitSkill();
      } else if (e.code === 'KeyF') {
        this.triggerFreezeSkill();
      } else if (e.code === 'KeyR') {
        this.triggerHerringSkill();
      } else if (e.code === 'KeyM') {
        this.toggleMute();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keysHeld.delete(e.code);
      if (e.code === 'Space' && this.save.state.settings.loupeMode === 'hold' && !this.session.loupeToggleOn) {
        this.setLoupeActive(false);
      }
    });
  }

  private clearLongPress(): void {
    if (this.longPressTimer !== null) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }

  private setLoupeActive(on: boolean): void {
    if (this.session.loupeActive === on) return;
    this.session.loupeActive = on;
    if (on) {
      this.audio.playSfx('loupe.on');
      this.audio.setMusicMuffled(true);
    } else {
      this.audio.setMusicMuffled(this.overlay === 'board');
    }
    this.renderHud();
  }

  public toggleUv(): void {
    this.ensureAudioStarted();
    this.session.uvActive = !this.session.uvActive;
    this.audio.playSfx('uv.on');
    if (this.session.uvActive) {
      this.showSpeech('Disco Truth Lamp ON — sweep to reveal glowing hidden clues!', 2.8, true);
    }
    this.renderHud();
  }

  public triggerBiscuitSkill(): void {
    this.ensureAudioStarted();
    if (this.session.cooldowns.biscuit > 0) return;
    if (this.session.charges.biscuit <= 0) {
      this.openOverlay('locker');
      return;
    }
    const remaining = this.session.entities.filter((e) => e.kind === 'clue' && !e.found);
    if (remaining.length === 0) {
      this.showSpeech('All clues found! Open the Case Board to bust the culprit!', 2.5);
      return;
    }
    const target = remaining[0];
    const tier = Math.max(1, this.save.state.skills.biscuit || 1);
    const cfg = SKILL_MAP.biscuit.tiers[tier - 1];
    this.session.charges.biscuit -= 1;
    this.session.cooldowns.biscuit = cfg.cooldownS ?? 14;
    this.session.biscuitHint = {
      x: target.x,
      y: target.y,
      radius: cfg.params.regionPx ?? 320,
      timer: cfg.durationS ?? 4.8,
    };
    this.camera.focusWorld(target.x, target.y, Math.max(this.camera.zoom, this.camera.minZoom * 1.4), 0.55);
    this.audio.playSfx('biscuit.fetch', { duckDb: 4 });
    this.showSpeech(
      target.tool === 'uv'
        ? 'WOOF! Biscuit smells UV evidence here — flip on your Disco Truth Lamp!'
        : target.tool === 'loupe'
          ? 'WOOF! Biscuit spotted something tiny — use Nosy Lens here!'
          : 'WOOF! Agent Biscuit fainted right next to a clue!',
      3.5
    );
    this.renderHud();
  }

  public triggerFreezeSkill(): void {
    this.ensureAudioStarted();
    if ((this.save.state.skills.freeze || 0) <= 0) {
      this.showSpeech('Solve Case 3 to unlock Say Cheese, Sleaze!', 2.4);
      return;
    }
    if (this.session.cooldowns.freeze > 0) return;
    if (this.session.charges.freeze <= 0) {
      this.openOverlay('locker');
      return;
    }
    const tier = this.save.state.skills.freeze;
    const cfg = SKILL_MAP.freeze.tiers[tier - 1];
    this.session.charges.freeze -= 1;
    this.session.cooldowns.freeze = cfg.cooldownS ?? 24;
    this.session.freezeTimer = cfg.durationS ?? 7;
    this.audio.playSfx('freeze.flash', { duckDb: 5 });
    this.audio.setMusicFreezeRate(true);
    this.showSpeech('SAY CHEESE, SLEAZE! Timer and crowd frozen!', 2.6);
    this.renderHud();
  }

  public triggerHerringSkill(): void {
    this.ensureAudioStarted();
    if ((this.save.state.skills.herring || 0) <= 0) {
      this.showSpeech('Solve Case 4 to unlock Herring Aid!', 2.4);
      return;
    }
    if (this.session.cooldowns.herring > 0) return;
    if (this.session.charges.herring <= 0) {
      this.openOverlay('locker');
      return;
    }
    const tier = this.save.state.skills.herring;
    const cfg = SKILL_MAP.herring.tiers[tier - 1];
    this.session.charges.herring -= 1;
    this.session.cooldowns.herring = cfg.cooldownS ?? 18;
    this.session.herringTimer = cfg.durationS ?? 10;
    this.audio.playSfx('herring.on');
    this.showSpeech('Herring Aid active — all 3 red herrings tagged!', 2.6);
    this.renderHud();
  }

  public useHunchSkill(): void {
    if (this.session.charges.hunch <= 0) {
      this.showSpeech('Upgrade Detective Hunch in Skills to eliminate wrong deductions!', 2.5);
      return;
    }
    const c = this.session.caseDef;
    const wrongSuspect = c.suspects.find(
      (s) => s.id !== c.culpritId && !this.session.clearedShortIds.has(s.shortId) && !this.session.eliminatedWrongChoices.has(s.id)
    );
    if (wrongSuspect) {
      this.session.charges.hunch -= 1;
      this.session.eliminatedWrongChoices.add(wrongSuspect.id);
      this.session.clearedShortIds.add(wrongSuspect.shortId);
      this.audio.playSfx('hunch.on');
      this.showSpeech(`HUNCH! Ruled out ${wrongSuspect.name}!`, 2.6);
      this.renderBoardModal();
      return;
    }
    const wrongHow = c.deductionHowOptions.find((o) => !o.correct && !this.session.eliminatedWrongChoices.has(o.id));
    if (wrongHow) {
      this.session.charges.hunch -= 1;
      this.session.eliminatedWrongChoices.add(wrongHow.id);
      this.audio.playSfx('hunch.on');
      this.renderBoardModal();
    }
  }

  private getUvRadius(): number {
    const tier = Math.max(1, this.save.state.skills.uv || 1);
    const frac = SKILL_MAP.uv.tiers[tier - 1].params.radiusFrac ?? 0.19;
    return Math.round(Math.min(this.camera.vw, this.camera.vh) * frac);
  }

  private getLoupeSpec(): { radius: number; zoom: number; glint: boolean } {
    const tier = Math.max(1, this.save.state.skills.loupe || 1);
    const p = SKILL_MAP.loupe.tiers[tier - 1].params;
    return { radius: p.radius ?? 78, zoom: p.zoom ?? 2.0, glint: Boolean(p.glint) };
  }

  public handleSceneTap(sx: number, sy: number, isTouch: boolean): { result: string; id?: string } {
    if (this.session.dizzyTimer > 0) return { result: 'dizzy' };
    const view = this.camera.getView(this.totalTime, this.renderer.mode === 'webgl2');
    const steadyTier = this.save.state.skills.steady || 0;
    const snapMul = steadyTier > 0 ? (SKILL_MAP.steady.tiers[steadyTier - 1].params.snapMul ?? 1.25) : 1;
    const baseSnap = isTouch ? 26 : 22;
    const loupe = this.getLoupeSpec();

    const hit = hitTestScene(sx, sy, {
      view,
      assets: this.assets,
      entities: this.session.entities,
      snapRadiusPx: baseSnap * snapMul,
      uvActive: this.session.uvActive,
      uvBeamX: this.pointerX,
      uvBeamY: this.pointerY,
      uvBeamRadius: this.getUvRadius(),
      loupeActive: this.session.loupeActive,
      loupeX: this.pointerX,
      loupeY: this.pointerY,
      loupeRadius: loupe.radius,
      collarMode: this.session.collarMode,
    });

    const pan = (sx / Math.max(1, this.camera.vw)) * 1.6 - 0.8;

    if (hit.kind === 'miss' || !hit.entity) {
      if (this.session.collarMode) {
        this.audio.playSfx('misclick.soft', { pan });
        this.showSpeech('Not them! Spot the guilty culprit in the crowd!', 2.0);
        return { result: 'miss' };
      }
      this.handleMisclick(pan);
      return { result: 'miss' };
    }

    const ent = hit.entity;

    // Collar Crowd Catch Finale!
    if (this.session.collarMode) {
      if (ent.id === this.session.caseDef.culpritId) {
        this.completeCollarVictory(sx, sy);
        return { result: 'collar_win', id: ent.id };
      } else {
        ent.wobbleAmp = 0.2;
        this.audio.playSfx('misclick.bonk', { pan });
        this.showSpeech(`Wait — that's ${ent.name}! Tap the real culprit!`, 2.2);
        return { result: 'collar_wrong', id: ent.id };
      }
    }

    if (ent.kind === 'clue') {
      this.collectClue(ent, sx, sy, pan);
      return { result: 'clue', id: ent.id };
    }

    if (ent.kind === 'gus') {
      this.collectGus(ent, sx, sy, pan);
      return { result: 'gus', id: ent.id };
    }

    if (ent.kind === 'gag') {
      this.triggerWildGag(ent, sx, sy, pan);
      return { result: 'gag', id: ent.id };
    }

    if (ent.kind === 'decoy') {
      this.triggerRedHerring(ent, sx, sy, pan);
      return { result: 'decoy', id: ent.id };
    }

    if (ent.kind === 'suspect') {
      ent.wobbleAmp = 0.16;
      const sus = this.session.caseDef.suspects.find((s) => s.id === ent.id);
      if (sus) {
        this.audio.playVoiceSyllables(sus.openingLine, sus.voice);
        this.showSpeech(`${sus.name}: "${sus.openingLine}" (Open Case Board to interrogate!)`, 3.4);
      }
      return { result: 'suspect', id: ent.id };
    }

    return { result: 'miss' };
  }

  private collectClue(ent: InteractiveEntity, sx: number, sy: number, pan: number): void {
    const clue = this.session.caseDef.clues.find((c) => c.id === ent.id)!;
    ent.found = true;
    this.session.foundClueIds.add(clue.id);
    this.save.state.stats.cluesFound += 1;

    // Combo progression
    const curlTier = this.save.state.skills.curl || 0;
    const comboWin = curlTier > 0 ? (SKILL_MAP.curl.tiers[curlTier - 1].params.comboWindowS ?? 8) : 6;
    const comboCap = curlTier >= 2 ? (SKILL_MAP.curl.tiers[curlTier - 1].params.maxMult ?? 2.5) : 2.0;
    this.session.combo = this.session.comboTimer > 0 ? this.session.combo + 1 : 1;
    this.session.comboTimer = comboWin;
    const mult = Math.min(comboCap, 1 + 0.15 * (this.session.combo - 1));
    this.session.score += Math.round(15 * mult);

    // Freeze Time Dividend (T3)
    if (this.session.freezeTimer > 0 && this.session.timeLeftS !== null && this.save.state.skills.freeze >= 3) {
      this.session.timeLeftS += 2;
    }

    // Apply machine-readable deduction effect to Case Board!
    if (clue.effect.startsWith('CLEARS:')) {
      this.session.clearedShortIds.add(clue.effect.split(':')[1]);
    } else if (
      clue.effect.startsWith('POINTS:') ||
      clue.effect.startsWith('BREAKS_ALIBI:') ||
      clue.effect.startsWith('CLINCHER:')
    ) {
      this.session.pointedShortIds.add(clue.effect.split(':')[1]);
    }

    // Case 6 Gus Finale Unlock Twist!
    if (
      this.session.caseDef.id === 'c06' &&
      !this.session.gusUnlockedInCase6 &&
      this.session.foundClueIds.has('c6_k_07') &&
      (this.session.foundClueIds.has('c6_k_08') || this.session.foundClueIds.has('c6_k_10'))
    ) {
      this.session.gusUnlockedInCase6 = true;
      const gusSus = this.session.entities.find((e) => e.id === 'c6_s_d');
      if (gusSus) gusSus.hidden = false;
      this.audio.playSfx('gag.scratch', { duckDb: 5 });
      this.showSpeech('PLOT TWIST! Hidden 4th Suspect UNLOCKED: GUS THE PIGEON!!', 5.0);
    } else {
      this.showSpeech(`${clue.name}: "${clue.quip}"`, 3.6);
    }

    // Tutorial progression
    if (!this.save.state.tutorial.done && this.session.caseDef.index === 1) {
      if (this.session.foundClueIds.size >= 3) {
        this.save.state.tutorial.done = true;
        this.save.flush();
      }
    }

    // Audio & FX
    const pitchStep = 1 + Math.min(9, this.session.foundClueIds.size - 1) * 0.045;
    const sfxSlot = clue.tool === 'uv' ? 'clue.uv' : clue.tool === 'loupe' ? 'clue.loupe' : 'clue.found';
    this.audio.playSfx(sfxSlot, { pan, pitchMul: pitchStep, duckDb: 3 });
    if (this.session.combo >= 4) this.audio.playSfx('combo.max');
    this.audio.setMusicIntensity(
      this.session.foundClueIds.size,
      this.session.combo,
      this.session.timeLeftS !== null && this.session.timeLeftS <= 30
    );

    this.renderer.spawnBurst(ent.x, ent.y, ['#FFC533', '#FF6B5B', '#1FD1C6', '#FFF8E7'], 20);
    this.camera.triggerShake(3.5, 0.14);
    if (navigator.vibrate) {
      try { navigator.vibrate(15); } catch {}
    }

    // Pop stamp + fly-to-board animation
    this.spawnCluePop(sx, sy, this.session.combo >= 2 ? `CLUE! ×${mult.toFixed(1)}` : 'CLUE!');
    this.spawnFlyPolaroid(sx, sy, ent.spriteKey);

    // Clear Biscuit hint if found
    if (this.session.biscuitHint && Math.hypot(this.session.biscuitHint.x - ent.x, this.session.biscuitHint.y - ent.y) < 120) {
      this.session.biscuitHint = null;
    }

    // Daily Chaos Butterfingers Cat modifier: nudges an unfound eye clue slightly every 3rd find!
    if (this.session.daily?.modifier === 'butterfingers' && this.session.foundClueIds.size % 3 === 0) {
      const next = this.session.entities.find((e) => e.kind === 'clue' && !e.found && e.tool === 'eye');
      if (next) {
        next.x = Math.max(300, Math.min(WORLD_W - 300, next.x + (Math.random() > 0.5 ? 90 : -90)));
      }
    }

    this.renderHud();
  }

  private collectGus(ent: InteractiveEntity, sx: number, sy: number, pan: number): void {
    ent.found = true;
    this.session.gusFoundThisRun = true;
    const bonus = this.session.daily?.modifier === 'pigeon_patrol' ? 50 : 25;
    this.session.score += bonus;
    this.audio.playSfx('gus.coo', { pan, duckDb: 4 });
    this.renderer.spawnBurst(ent.x, ent.y, ['#FFC533', '#FFF8E7', '#B6FF3B'], 24);
    this.spawnCluePop(sx, sy, `GUS! +${bonus}`);
    const note = this.session.caseDef.gusSpot?.cardNote ?? '"— A Friend"';
    this.showSpeech(`SPOT GUS BONUS! Golden Feather found! Card reads: ${note}`, 4.5);

    const cp = this.ensureCaseProgress(this.session.caseDef.id);
    cp.gusSpotted = true;
    this.save.flush();
    this.renderHud();
  }

  private triggerWildGag(ent: InteractiveEntity, sx: number, sy: number, pan: number): void {
    const gag = this.session.caseDef.wildGags.find((g) => g.id === ent.id)!;
    ent.gagAnimTimer = 1.0;
    ent.wobbleAmp = 0.25;
    this.audio.playSfx(gag.sfx || 'gag.boing', { pan, duckDb: 3 });
    this.renderer.spawnBurst(ent.x, ent.y, ['#FF6B5B', '#FFC533', '#B6FF3B'], 16);

    const isNew = !this.session.gagsTappedThisRun.has(gag.id);
    if (isNew) {
      this.session.gagsTappedThisRun.add(gag.id);
      this.session.score += 15;
      // Fable's genius economy link: tapping new Wild Gags refills +1 gadget charge!
      this.session.charges.biscuit += 1;
      if ((this.save.state.skills.freeze || 0) > 0) this.session.charges.freeze += 1;
      if ((this.save.state.skills.herring || 0) > 0) this.session.charges.herring += 1;

      const cp = this.ensureCaseProgress(this.session.caseDef.id);
      if (!cp.gagsFound.includes(gag.id)) cp.gagsFound.push(gag.id);
      this.save.flush();
      this.spawnCluePop(sx, sy, 'WILD GAG! +1⚡');
    } else {
      this.spawnCluePop(sx, sy, 'HAHA!');
    }
    this.showSpeech(`${gag.name}: ${gag.tapQuip}`, 4.0);
    this.renderHud();
  }

  private triggerRedHerring(ent: InteractiveEntity, sx: number, sy: number, pan: number): void {
    const rh = this.session.caseDef.redHerrings.find((r) => r.id === ent.id)!;
    ent.wobbleAmp = 0.3;

    // Herring Aid T3 Debunk converts red herrings into +5 DP & +2s!
    if (this.session.herringTimer > 0 && (this.save.state.skills.herring || 0) >= 3) {
      ent.hidden = true;
      this.session.score += 15;
      if (this.session.timeLeftS !== null) this.session.timeLeftS += 2;
      this.audio.playSfx('clue.found', { pan });
      this.spawnCluePop(sx, sy, 'DEBUNKED! +15');
      this.showSpeech(`DEBUNKED ${rh.name}! +2s bonus!`, 2.6);
      this.renderHud();
      return;
    }

    this.audio.playSfx('decoy.quip', { pan });
    this.spawnCluePop(sx, sy, '🐟 RED HERRING!');
    this.showSpeech(`${rh.name}: "${rh.quip}"`, 3.4);

    if (this.session.difficulty !== 'rookie') {
      this.handleMisclick(pan, true);
    }
  }

  private handleMisclick(pan: number, fromDecoy = false): void {
    const diff = DIFFICULTIES[this.session.difficulty];
    const steadyTier = this.save.state.skills.steady || 0;
    const curlTier = this.save.state.skills.curl || 0;

    if (steadyTier >= 2 && !this.session.firstMisclickForgiven) {
      this.session.firstMisclickForgiven = true;
      this.audio.playSfx('misclick.soft', { pan });
      this.showSpeech('Steady Hands forgave your first slip!', 1.8);
      return;
    }

    this.session.misclicks += 1;
    this.save.state.stats.misclicks += 1;

    if (curlTier >= 3 && !this.session.firstComboMissForgiven) {
      this.session.firstComboMissForgiven = true;
    } else {
      this.session.combo = 0;
      this.session.comboTimer = 0;
    }

    if (diff.misclickScorePenalty > 0) {
      this.session.score = Math.max(0, this.session.score - diff.misclickScorePenalty);
    }
    if (diff.misclickTimePenaltyS > 0 && this.session.timeLeftS !== null) {
      const pen = steadyTier >= 3 ? Math.ceil(diff.misclickTimePenaltyS * 0.5) : diff.misclickTimePenaltyS;
      this.session.timeLeftS = Math.max(0, this.session.timeLeftS - pen);
    }

    const now = this.totalTime;
    this.session.recentMisclickTimes.push(now);
    this.session.recentMisclickTimes = this.session.recentMisclickTimes.filter((t) => now - t < 2.2);

    const dizzyThresh = diff.dizzyThreshold + (steadyTier >= 3 ? 2 : 0);
    if (this.session.recentMisclickTimes.length >= dizzyThresh) {
      this.session.dizzyTimer = diff.dizzyDurationS;
      this.session.recentMisclickTimes = [];
      this.audio.playSfx('misclick.dizzy', { pan });
      this.camera.triggerShake(7, 0.3);
      this.showSpeech('Slow down, detective! Tap carefully — dizzy for 2s!', 2.2);
    } else if (!fromDecoy) {
      this.audio.playSfx(this.session.difficulty === 'rookie' ? 'misclick.soft' : 'misclick.bonk', { pan });
    }
    this.renderHud();
  }

  private spawnCluePop(sx: number, sy: number, label: string): void {
    const el = document.createElement('div');
    el.className = 'clue-pop-stamp';
    el.style.left = `${sx}px`;
    el.style.top = `${sy}px`;
    el.textContent = label;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 700);
  }

  private spawnFlyPolaroid(sx: number, sy: number, spriteKey: string): void {
    const boardBtn = this.hudTop.querySelector('[data-board-btn]') as HTMLElement | null;
    const dst = boardBtn?.getBoundingClientRect() ?? { left: window.innerWidth - 90, top: 24 };
    const card = document.createElement('div');
    card.className = 'fly-polaroid';
    card.style.left = `${sx - 38}px`;
    card.style.top = `${sy - 38}px`;
    card.innerHTML = `<img src="./${spriteKey}" alt="">`;
    document.body.appendChild(card);

    if (card.animate) {
      const anim = card.animate(
        [
          { transform: 'translate(0, 0) scale(1.15) rotate(-8deg)', opacity: 1 },
          {
            transform: `translate(${(dst.left - sx) * 0.5}px, ${(dst.top - sy) * 0.5 - 65}px) scale(0.95) rotate(10deg)`,
            opacity: 1,
          },
          { transform: `translate(${dst.left - sx}px, ${dst.top - sy}px) scale(0.35) rotate(-6deg)`, opacity: 0.2 },
        ],
        { duration: 540, easing: 'cubic-bezier(0.33, 1, 0.68, 1)' }
      );
      anim.onfinish = () => {
        card.remove();
        this.audio.playSfx('board.pin');
      };
    } else {
      setTimeout(() => card.remove(), 520);
    }
  }

  public showSpeech(text: string, durationS = 3.2, isUv = false): void {
    this.speechBanner.textContent = text;
    this.speechBanner.className = `speech-banner visible${isUv ? ' uv-tip' : ''}`;
    this.speechTimer = durationS;
  }

  // --- Overlays & Case Board / Deduction / Collar / Results ---

  public openOverlay(kind: OverlayKind): void {
    this.ensureAudioStarted();
    this.overlay = kind;
    this.audio.playSfx('ui.open');
    // Case Board keeps gameplay active; Pause, Locker, HQ, Skills, Results, Failed call gameplayStop!
    if (kind !== 'board') {
      this.sdk.gameplayStop();
    }
    this.audio.setMusicMuffled(true);

    if (kind === 'board') this.renderBoardModal();
    else if (kind === 'hq') this.renderHqModal();
    else if (kind === 'skills') this.renderSkillsModal();
    else if (kind === 'pause') this.renderPauseModal();
    else if (kind === 'locker') this.renderLockerModal();
    else if (kind === 'results') this.renderResultsModal();
    else if (kind === 'failed') this.renderFailedModal();
  }

  public closeOverlay(): void {
    if (this.overlay === 'none') return;
    const prev = this.overlay;
    this.overlay = 'none';
    this.modalHost.innerHTML = '';
    this.audio.playSfx('ui.close');
    this.audio.setMusicMuffled(this.session.loupeActive);
    if (prev !== 'board') {
      this.sdk.gameplayStart();
    }
    this.renderHud();
  }

  private getRequiredCount(): number {
    return Math.min(this.session.caseDef.clues.length, DIFFICULTIES[this.session.difficulty].requiredClues);
  }

  private renderBoardModal(): void {
    const s = this.session;
    const c = s.caseDef;
    const diff = DIFFICULTIES[s.difficulty];
    const req = this.getRequiredCount();
    const canAccuse = s.foundClueIds.size >= Math.min(6, req);

    const foundClues = c.clues.filter((cl) => s.foundClueIds.has(cl.id));
    const activeSuspect = c.suspects.find((x) => x.id === s.activeInterrogateId) ?? null;

    const suspectHtml = c.suspects
      .map((sus) => {
        const locked = Boolean(sus.hiddenUntilClues?.length) && !s.gusUnlockedInCase6;
        const cleared = s.clearedShortIds.has(sus.shortId);
        const pointed = s.pointedShortIds.has(sus.shortId);
        const selected = s.selectedSuspectId === sus.id;
        return `
          <div class="suspect-card ${locked ? 'locked' : ''} ${cleared ? 'cleared' : ''} ${selected ? 'selected' : ''}" data-sus="${sus.id}">
            ${cleared ? '<div class="stamp-tag cleared">CLEARED</div>' : pointed && !locked ? '<div class="stamp-tag suspect">SUSPECT!</div>' : ''}
            <img src="./${sus.portraitKey}" alt="${locked ? 'Unknown Suspect' : sus.name}" />
            <div class="suspect-name">${locked ? '??? (Hidden 4th Suspect)' : sus.name}</div>
            <div class="suspect-role">${locked ? 'Find the Golden Feather + Nest/Helmet' : sus.role}</div>
            ${locked ? '' : `<div class="suspect-alibi">Alibi: "${sus.alibi}"</div>`}
            ${locked ? '' : `<button class="btn btn-teal" style="min-height:34px;font-size:12px" data-interrogate="${sus.id}">💬 Interrogate</button>`}
          </div>
        `;
      })
      .join('');

    const interrogateHtml = activeSuspect
      ? `
        <div class="interrogate-box">
          <strong>🎙️ Interrogating ${activeSuspect.name}:</strong>
          <div class="interrogate-line">"${s.lastInterrogateText ?? activeSuspect.openingLine}"</div>
          <div class="reply-row">
            ${activeSuspect.replies
              .map(
                (r, idx) =>
                  `<button class="btn ${r.isBonus ? 'btn-gold' : ''}" data-reply="${activeSuspect.id}:${idx}">${r.isBonus ? '★ ' : ''}${r.label}</button>`
              )
              .join('')}
          </div>
        </div>
      `
      : '';

    const howHtml = diff.requiresHow
      ? `
        <div>
          <strong>HOW was it done?</strong>
          <div class="deduction-choices">
            ${c.deductionHowOptions
              .map(
                (o) =>
                  `<button class="choice-pill ${s.selectedHowId === o.id ? 'selected' : ''} ${s.eliminatedWrongChoices.has(o.id) ? 'eliminated' : ''}" data-how="${o.id}">${o.label}</button>`
              )
              .join('')}
          </div>
        </div>
      `
      : '';

    const whyHtml = diff.requiresWhy
      ? `
        <div>
          <strong>WHY did they do it? (Mastermind)</strong>
          <div class="deduction-choices">
            ${c.deductionWhyOptions
              .map(
                (o) =>
                  `<button class="choice-pill ${s.selectedWhyId === o.id ? 'selected' : ''} ${s.eliminatedWrongChoices.has(o.id) ? 'eliminated' : ''}" data-why="${o.id}">${o.label}</button>`
              )
              .join('')}
          </div>
        </div>
      `
      : '';

    const factsHtml =
      foundClues.length > 0
        ? `<div class="facts-list">${foundClues
            .map(
              (cl) =>
                `<div class="fact-note ${cl.effect.startsWith('CLINCHER') ? 'clincher' : ''}">📌 <strong>${cl.name}:</strong> ${cl.fact}</div>`
            )
            .join('')}</div>`
        : '<div class="fact-note">No clues pinned yet! Explore the 2.5D scene and tap suspicious items.</div>';

    const readyToStamp =
      canAccuse &&
      Boolean(s.selectedSuspectId) &&
      (!diff.requiresHow || Boolean(s.selectedHowId)) &&
      (!diff.requiresWhy || Boolean(s.selectedWhyId));

    this.modalHost.innerHTML = `
      <div class="modal-backdrop" data-close-bg="1">
        <div class="modal-card corkboard">
          <div class="modal-header">
            <h2 class="modal-title">📌 CASE BOARD — ${c.title}</h2>
            <div style="display:flex;gap:8px;">
              ${s.charges.hunch > 0 ? `<button class="btn btn-gold" data-hunch="1">💡 Hunch (${s.charges.hunch})</button>` : ''}
              <button class="btn" data-close="1">Back to Scene</button>
            </div>
          </div>

          ${s.wrongEndingBanner ? `<div class="interrogate-box" style="border-color:#D92B3A;background:#FFE5E8;"><strong>😅 WRONG ACCUSATION!</strong> ${s.wrongEndingBanner}</div>` : ''}

          <div class="suspects-grid">${suspectHtml}</div>
          ${interrogateHtml}
          ${factsHtml}

          <div class="deduction-panel">
            ${howHtml}
            ${whyHtml}
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
              <div>
                ${
                  canAccuse
                    ? s.selectedSuspectId
                      ? `<strong>Ready to accuse:</strong> ${c.suspects.find((x) => x.id === s.selectedSuspectId)?.name}`
                      : 'Click a suspect photo above to select the culprit!'
                    : `Find at least <strong>${Math.min(6, req)} clues</strong> to unlock the BUSTED! stamp (${s.foundClueIds.size}/${Math.min(6, req)}).`
                }
              </div>
              <button class="btn btn-red" style="font-family:var(--font-display);font-size:22px;padding:8px 22px;" data-accuse="1" ${readyToStamp ? '' : 'disabled'}>
                🚨 SLAM BUSTED! STAMP
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.modalHost.querySelector('[data-close]')?.addEventListener('click', () => this.closeOverlay());
    this.modalHost.querySelector('[data-hunch]')?.addEventListener('click', () => this.useHunchSkill());

    this.modalHost.querySelectorAll<HTMLElement>('[data-sus]').forEach((el) => {
      el.addEventListener('click', (ev) => {
        if ((ev.target as HTMLElement).closest('[data-interrogate]')) return;
        const id = el.dataset.sus!;
        const sus = c.suspects.find((x) => x.id === id);
        if (!sus || (sus.hiddenUntilClues?.length && !s.gusUnlockedInCase6)) return;
        s.selectedSuspectId = id;
        this.audio.playSfx('ui.tap');
        this.renderBoardModal();
      });
    });

    this.modalHost.querySelectorAll<HTMLElement>('[data-interrogate]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.interrogate!;
        const sus = c.suspects.find((x) => x.id === id)!;
        s.activeInterrogateId = id;
        s.lastInterrogateText = sus.openingLine;
        this.audio.playVoiceSyllables(sus.openingLine, sus.voice);
        this.renderBoardModal();
      });
    });

    this.modalHost.querySelectorAll<HTMLElement>('[data-reply]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [sid, idxStr] = btn.dataset.reply!.split(':');
        const sus = c.suspects.find((x) => x.id === sid)!;
        const rep = sus.replies[Number(idxStr)];
        s.lastInterrogateText = `${rep.response}${rep.bonusFact ? ` ★ TIP: ${rep.bonusFact}` : ''}`;
        if (rep.isBonus) s.interrogatedBonus.add(sid);
        this.audio.playVoiceSyllables(rep.response, sus.voice);
        this.audio.playSfx('ui.tap');
        this.renderBoardModal();
      });
    });

    this.modalHost.querySelectorAll<HTMLElement>('[data-how]').forEach((btn) => {
      btn.addEventListener('click', () => {
        s.selectedHowId = btn.dataset.how!;
        this.audio.playSfx('ui.tap');
        this.renderBoardModal();
      });
    });

    this.modalHost.querySelectorAll<HTMLElement>('[data-why]').forEach((btn) => {
      btn.addEventListener('click', () => {
        s.selectedWhyId = btn.dataset.why!;
        this.audio.playSfx('ui.tap');
        this.renderBoardModal();
      });
    });

    this.modalHost.querySelector('[data-accuse]')?.addEventListener('click', () => this.submitAccusation());
  }

  private submitAccusation(): void {
    const s = this.session;
    const c = s.caseDef;
    const diff = DIFFICULTIES[s.difficulty];
    const suspectRight = s.selectedSuspectId === c.culpritId;
    const howRight = !diff.requiresHow || Boolean(c.deductionHowOptions.find((o) => o.id === s.selectedHowId)?.correct);
    const whyRight = !diff.requiresWhy || Boolean(c.deductionWhyOptions.find((o) => o.id === s.selectedWhyId)?.correct);

    if (suspectRight && howRight && whyRight) {
      // Enter COLLAR crowd catch beat! ("Where's Waldo" finale!)
      this.overlay = 'none';
      this.modalHost.innerHTML = '';
      this.audio.setMusicMuffled(false);
      this.audio.playSfx('accuse.drumroll', { duckDb: 5 });
      s.collarMode = true;
      s.uvActive = false;
      this.setLoupeActive(false);

      const culprit = c.suspects.find((x) => x.id === c.culpritId)!;
      this.collarBanner.textContent = `🚨 COLLAR THE CULPRIT! Tap ${culprit.name} in the scene!`;
      this.collarBanner.style.display = 'block';

      // Pull back camera so player sees the whole diorama crowd!
      this.camera.focusWorld(WORLD_W * 0.5, WORLD_H * 0.5, this.camera.minZoom, 0.55);
      this.renderHud();
    } else {
      s.wrongAccusations += 1;
      const accused = c.suspects.find((x) => x.id === s.selectedSuspectId);
      this.audio.playSfx('stg.wrong', { duckDb: 6 });
      const msg = !suspectRight && accused?.wrongAccusationEnding
        ? accused.wrongAccusationEnding
        : 'Wait — check the How/Why details on your Case Board! "I’d like to revise my previous accusation."';

      if (diff.wrongAccusationFails) {
        s.wrongEndingBanner = msg;
        this.openOverlay('failed');
      } else {
        s.score = Math.max(0, s.score - 40);
        s.wrongEndingBanner = msg;
        this.renderBoardModal();
      }
    }
  }

  private completeCollarVictory(sx: number, sy: number): void {
    const s = this.session;
    const c = s.caseDef;
    s.collarMode = false;
    this.collarBanner.style.display = 'none';
    this.sdk.gameplayStop();

    this.audio.playSfx('stg.busted', { duckDb: 7 });
    this.renderer.spawnBurst(
      s.entities.find((e) => e.id === c.culpritId)?.x ?? WORLD_W * 0.5,
      s.entities.find((e) => e.id === c.culpritId)?.y ?? WORLD_H * 0.5,
      ['#FFC533', '#D92B3A', '#1FD1C6', '#B6FF3B', '#FFF8E7'],
      42
    );

    // Dramatic BUSTED! full-screen slam
    const slam = document.createElement('div');
    slam.className = 'busted-slam';
    slam.innerHTML = `<div class="busted-stamp-box">BUSTED!</div>`;
    document.body.appendChild(slam);

    // Compute Stars (1-3) and Detective Points
    const diff = DIFFICULTIES[s.difficulty];
    let stars: 1 | 2 | 3 = 1;
    if (s.foundClueIds.size >= c.clues.length && s.wrongAccusations === 0 && !s.usedRevealHint) {
      stars = s.misclicks <= 2 ? 3 : 2;
    } else if (s.wrongAccusations === 0 && s.misclicks <= 4) {
      stars = 2;
    }

    const cp = this.ensureCaseProgress(c.id);
    const prevStars = Math.max(0, cp.stars.rookie ?? 0, cp.stars.classic ?? 0, cp.stars.mastermind ?? 0, cp.stars.daily ?? 0);
    const prevModeSolved = Boolean(cp.solved[s.difficulty]);
    cp.solved[s.difficulty] = true;
    cp.stars[s.difficulty] = Math.max(cp.stars[s.difficulty] ?? 0, stars) as 1 | 2 | 3;
    const ms = Math.round(s.elapsedS * 1000);
    if (!cp.bestTimeMs[s.difficulty] || ms < cp.bestTimeMs[s.difficulty]!) {
      cp.bestTimeMs[s.difficulty] = ms;
    }

    const newBestStars = Math.max(prevStars, stars);
    const newStarsGained = Math.max(0, newBestStars - prevStars);
    const starBonus = newStarsGained * 35;

    const timeBonus = s.timeLeftS !== null ? Math.round(s.timeLeftS * 2) : 0;
    const accuracyBonus = Math.max(0, 50 - s.misclicks * 10);
    const rawScore = s.score + timeBonus + accuracyBonus;
    const replayFactor = prevModeSolved ? 0.55 : 1.0;

    // Daily streak & Fresh Eyes bonus
    const today = getUtcDateString();
    const firstOfDay = this.save.state.daily.lastPlayed !== today;
    const freshEyes = firstOfDay ? 1.35 : 1.0;
    this.save.state.daily.lastPlayed = today;
    if (s.difficulty === 'daily') {
      this.save.state.daily.date = today;
      this.save.state.daily.streak += 1;
      this.save.state.daily.bestScore = Math.max(this.save.state.daily.bestScore, rawScore);
    }

    const dpEarned = Math.round(rawScore * diff.dpMultiplier * replayFactor * freshEyes) + starBonus;
    const oldRank = getRankForClout(this.save.state.clout).name;
    this.save.state.dpEarnedTotal += dpEarned;
    this.save.state.clout += dpEarned;
    this.save.state.stats.casesSolved += 1;
    const newRank = getRankForClout(this.save.state.clout).name;

    // Grant story-unlocked free Tier 1 skill
    if (c.grantsSkill && (this.save.state.skills[c.grantsSkill] ?? 0) === 0) {
      this.save.state.skills[c.grantsSkill] = 1;
    }

    // Check "I Knew It Was The Pigeon" 5-case Gus achievement
    let gusAchievementUnlocked = false;
    if (c.id === 'c06' && getGusCount(this.save.state) >= 5 && !this.save.state.trophies.includes('pigeon_mastermind')) {
      this.save.state.trophies.push('pigeon_mastermind');
      gusAchievementUnlocked = true;
    }

    this.save.flush();

    // CrazyGames SDK milestones
    const totalStars = getTotalStars(this.save.state);
    this.sdk.reportCompletion((totalStars / 18) * 100);
    if (newRank !== oldRank || (stars === 3 && prevStars < 3)) {
      this.sdk.happytime();
    }

    s.lastResults = {
      stars,
      dpEarned,
      starBonus,
      newRank: newRank !== oldRank ? newRank : undefined,
      endingText: c.rightEnding,
      postCredits: c.postCredits,
      gusAchievementUnlocked,
    };

    const delay = this.qaMode || this.captureMode ? 120 : 1250;
    setTimeout(() => {
      slam.remove();
      this.audio.playSfx('stars.tick');
      this.openOverlay('results');
    }, delay);
  }

  private renderResultsModal(): void {
    const s = this.session;
    const r = s.lastResults!;
    const nextIdx = s.caseDef.index; // 1..5 -> CASES[nextIdx]
    const nextCase = CASES[nextIdx] ?? null;
    const totalStars = getTotalStars(this.save.state);
    const canGoNext = nextCase && totalStars >= nextCase.unlockStars;
    const showRewarded = this.sdk.canShowRewardedButtons() && !s.usedDoubleAd;

    this.modalHost.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card" style="text-align:center;">
          <div style="font-family:var(--font-display);font-size:48px;color:var(--mustard);text-shadow:3px 3px 0 var(--ink);">
            CASE CLOSED! ${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)}
          </div>
          <p style="font-size:16px;line-height:1.45;background:var(--panel-light);padding:12px 16px;border-radius:12px;border:2px solid var(--mustard);">
            ${r.endingText}
          </p>
          ${r.postCredits ? `<p style="font-family:var(--font-type);font-size:13px;color:#FFE4A3;">${r.postCredits}</p>` : ''}
          ${r.gusAchievementUnlocked ? `<div class="stat-pill" style="margin:6px auto;">🐦 ACHIEVEMENT UNLOCKED: "I Knew It Was The Pigeon!"</div>` : ''}
          ${r.newRank ? `<div class="stat-pill" style="margin:6px auto;border-color:#B6FF3B;">🏅 RANK UP: ${r.newRank}!</div>` : ''}
          ${s.caseDef.grantsSkill ? `<div class="stat-pill" style="margin:6px auto;border-color:#1FD1C6;">⚡ NEW GADGET READY: ${SKILL_MAP[s.caseDef.grantsSkill].name}!</div>` : ''}

          <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;margin:14px 0;">
            <div class="stat-pill">💰 +${r.dpEarned} Detective Points</div>
            <div class="stat-pill">🏦 Balance: ${getDpBalance(this.save.state)} DP</div>
            <div class="stat-pill">⭐ Total Stars: ${totalStars}/18</div>
          </div>

          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-top:12px;">
            ${
              showRewarded
                ? `<button class="btn btn-gold" data-rewarded="double_dp">▶ Watch Video for 2× DP (+${r.dpEarned - r.starBonus})</button>`
                : this.sdk.portal === 'crazygames' && !this.sdk.adsOff && this.sdk.adblock
                  ? '<div class="rewarded-note">Video bonuses unavailable</div>'
                  : ''
            }
            <button class="btn btn-teal" data-open-skills="1">⚡ Upgrade Skills</button>
            <button class="btn" data-open-hq="1">🗺️ Case Map</button>
            ${
              nextCase
                ? `<button class="btn btn-gold" data-next-case="${nextCase.id}">${canGoNext ? `Next Case: ${nextCase.title} →` : `Replay for ${nextCase.unlockStars}★`}</button>`
                : `<button class="btn btn-gold" data-start-daily="1">🎲 Play Daily Chaos!</button>`
            }
          </div>
        </div>
      </div>
    `;

    this.modalHost.querySelector('[data-rewarded="double_dp"]')?.addEventListener('click', async () => {
      const res = await this.sdk.requestAd('rewarded', this.adHooks());
      if (res.ok) {
        s.usedDoubleAd = true;
        const extra = Math.max(20, r.dpEarned - r.starBonus);
        this.save.state.dpBonusGrants += extra;
        this.save.flush();
        this.audio.playSfx('stars.tick');
        this.renderResultsModal();
      } else {
        this.renderResultsModal();
      }
    });

    this.modalHost.querySelector('[data-open-skills]')?.addEventListener('click', () => this.openOverlay('skills'));
    this.modalHost.querySelector('[data-open-hq]')?.addEventListener('click', () => this.openOverlay('hq'));
    this.modalHost.querySelector('[data-start-daily]')?.addEventListener('click', () => this.startDailyCase());

    this.modalHost.querySelector<HTMLElement>('[data-next-case]')?.addEventListener('click', async (ev) => {
      const targetId = (ev.currentTarget as HTMLElement).dataset.nextCase!;
      // CrazyGames Midgame Gate: ONLY on Results -> Next Case, never before Case 2 complete!
      if (this.sdk.canOfferMidgame(this.save.state.stats.casesSolved, this.save.state.tutorial.done, s.usedOvertime)) {
        await this.sdk.requestAd('midgame', this.adHooks());
      }
      const nextDiff: Difficulty = targetId === 'c01' ? 'rookie' : s.difficulty === 'rookie' && targetId === 'c02' ? 'classic' : s.difficulty;
      await this.loadCase(canGoNext ? targetId : s.caseDef.id, nextDiff === 'daily' ? 'classic' : nextDiff);
      this.sdk.gameplayStart();
    });
  }

  private renderFailedModal(): void {
    const s = this.session;
    const dp = getDpBalance(this.save.state);
    const showRewarded = this.sdk.canShowRewardedButtons() && !s.usedOvertime;

    this.modalHost.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card" style="text-align:center;">
          <h2 class="modal-title" style="color:#FF6B5B;">⏰ CASE COLD!</h2>
          <p>${s.wrongEndingBanner || 'Time ran out before the culprit could be collared!'}</p>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-top:14px;">
            ${showRewarded ? `<button class="btn btn-gold" data-rewarded="overtime">▶ Watch Video: +30s Overtime</button>` : ''}
            <button class="btn btn-teal" data-dp-overtime="1" ${dp >= 100 ? '' : 'disabled'}>💰 Spend 100 DP (+30s)</button>
            <button class="btn btn-red" data-retry="1">🔄 Retry Case</button>
            <button class="btn" data-open-hq="1">🗺️ Case Map</button>
          </div>
        </div>
      </div>
    `;

    const grantOvertime = () => {
      s.usedOvertime = true;
      s.wrongEndingBanner = null;
      if (s.timeLeftS !== null) s.timeLeftS += 30;
      this.closeOverlay();
      this.showSpeech('+30 seconds Overtime! Bust that culprit!', 2.5);
    };

    this.modalHost.querySelector('[data-rewarded="overtime"]')?.addEventListener('click', async () => {
      const res = await this.sdk.requestAd('rewarded', this.adHooks());
      if (res.ok) grantOvertime();
      else this.renderFailedModal();
    });
    this.modalHost.querySelector('[data-dp-overtime]')?.addEventListener('click', () => {
      if (getDpBalance(this.save.state) < 100) return;
      this.save.state.consumableSpends += 100;
      this.save.flush();
      grantOvertime();
    });
    this.modalHost.querySelector('[data-retry]')?.addEventListener('click', async () => {
      await this.loadCase(s.caseDef.id, s.difficulty, s.daily);
      this.sdk.gameplayStart();
    });
    this.modalHost.querySelector('[data-open-hq]')?.addEventListener('click', () => this.openOverlay('hq'));
  }

  private renderHqModal(): void {
    const totalStars = getTotalStars(this.save.state);
    const rank = getRankForClout(this.save.state.clout);
    const daily = generateDailyChallenge(CASES);
    const dailyCase = getCaseById(daily.caseId);
    const currentDiff = this.save.state.settings.difficulty;
    const gusFound = getGusCount(this.save.state);

    const cardsHtml = CASES.map((c) => {
      const cp = this.save.state.cases[c.id];
      const stars = Math.max(0, cp?.stars.rookie ?? 0, cp?.stars.classic ?? 0, cp?.stars.mastermind ?? 0);
      const unlocked = totalStars >= c.unlockStars || c.index === 1;
      const gagsCount = cp?.gagsFound.length ?? 0;
      return `
        <div class="case-card ${unlocked ? '' : 'locked'}">
          <img src="./${c.platePath}" alt="${c.title}" />
          <div class="case-card-body">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong>Case #${c.index}: ${c.title}</strong>
              <span style="color:var(--mustard);">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>
            </div>
            <div style="font-size:12px;opacity:0.84;">${c.setting} · 🎭 Gags ${gagsCount}/3${cp?.gusSpotted ? ' · 🐦 Gus!' : ''}</div>
            <button class="btn ${unlocked ? 'btn-gold' : ''}" data-play-case="${c.id}" ${unlocked ? '' : 'disabled'}>
              ${unlocked ? '🔎 Investigate' : `🔒 Need ${c.unlockStars}★`}
            </button>
          </div>
        </div>
      `;
    }).join('');

    this.modalHost.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2 class="modal-title">🗺️ DETECTIVE HQ — ${rank.badge} ${rank.name}</h2>
            <div style="display:flex;gap:8px;align-items:center;">
              <span class="stat-pill">⭐ ${totalStars}/18</span>
              <span class="stat-pill">🐦 Gus ${gusFound}/5</span>
              <span class="stat-pill">💰 ${getDpBalance(this.save.state)} DP</span>
              <button class="btn" data-close="1">Close</button>
            </div>
          </div>

          <div class="daily-card">
            <div>
              <div style="font-family:var(--font-display);font-size:24px;color:var(--uv-lime);">🎲 DAILY CHAOS CASE (${daily.utcDate})</div>
              <div style="font-size:13px;"><strong>${dailyCase.title}</strong> · Modifier: <strong>${daily.modifierName}</strong> — ${daily.modifierDesc}</div>
              <div style="font-size:12px;opacity:0.85;">🔥 Streak: ${this.save.state.daily.streak} days · 2× DP Multiplier!</div>
            </div>
            <button class="btn btn-uv" data-play-daily="1">⚡ Play Daily Chaos</button>
          </div>

          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
            <strong>Difficulty:</strong>
            ${(['rookie', 'classic', 'mastermind'] as Difficulty[])
              .map(
                (d) =>
                  `<button class="btn ${currentDiff === d ? 'btn-gold' : ''}" data-set-diff="${d}">${DIFFICULTIES[d].name}</button>`
              )
              .join('')}
          </div>

          <div class="cases-grid">${cardsHtml}</div>
        </div>
      </div>
    `;

    this.modalHost.querySelector('[data-close]')?.addEventListener('click', () => this.closeOverlay());
    this.modalHost.querySelector('[data-play-daily]')?.addEventListener('click', () => this.startDailyCase());
    this.modalHost.querySelectorAll<HTMLElement>('[data-set-diff]').forEach((b) => {
      b.addEventListener('click', () => {
        this.save.state.settings.difficulty = b.dataset.setDiff as Difficulty;
        this.save.flush();
        this.renderHqModal();
      });
    });
    this.modalHost.querySelectorAll<HTMLElement>('[data-play-case]').forEach((b) => {
      b.addEventListener('click', async () => {
        const cid = b.dataset.playCase!;
        await this.loadCase(cid, this.save.state.settings.difficulty);
        this.sdk.gameplayStart();
      });
    });
  }

  private async startDailyCase(): Promise<void> {
    const daily = generateDailyChallenge(CASES);
    await this.loadCase(daily.caseId, 'daily', daily);
    this.sdk.gameplayStart();
  }

  private renderSkillsModal(): void {
    const dp = getDpBalance(this.save.state);
    const cards = SKILLS.map((sk) => {
      const curTier = this.save.state.skills[sk.id] ?? 0;
      const maxed = curTier >= 3;
      const next = maxed ? null : sk.tiers[curTier as 0 | 1 | 2];
      const canBuy = Boolean(next && dp >= next.cost);
      const dots = [1, 2, 3].map((i) => `<span class="tier-dot ${curTier >= i ? 'on' : ''}"></span>`).join('');
      return `
        <div class="skill-card">
          <div class="skill-card-body">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong>${sk.icon} ${sk.name}</strong>
              <div class="tier-dots">${dots}</div>
            </div>
            <div style="font-size:12px;color:#FFE4A3;">${sk.subtitle}</div>
            <div style="font-size:12.5px;opacity:0.9;flex:1;">${next ? next.desc : sk.tiers[2].desc}</div>
            ${
              maxed
                ? `<button class="btn" disabled>✅ MAX TIER</button>`
                : `<button class="btn ${canBuy ? 'btn-gold' : ''}" data-buy-skill="${sk.id}" ${canBuy ? '' : 'disabled'}>
                    ${next!.cost === 0 ? 'Unlock Free' : `Upgrade Tier ${curTier + 1} · ${next!.cost} DP`}
                   </button>`
            }
          </div>
        </div>
      `;
    }).join('');

    this.modalHost.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2 class="modal-title">⚡ DETECTIVE SKILLS & GADGETS</h2>
            <div style="display:flex;gap:8px;align-items:center;">
              <span class="stat-pill">💰 ${dp} DP</span>
              <button class="btn" data-close="1">Back</button>
            </div>
          </div>
          <div class="skills-grid">${cards}</div>
        </div>
      </div>
    `;

    this.modalHost.querySelector('[data-close]')?.addEventListener('click', () => this.closeOverlay());
    this.modalHost.querySelectorAll<HTMLElement>('[data-buy-skill]').forEach((b) => {
      b.addEventListener('click', () => {
        const sid = b.dataset.buySkill as SkillId;
        const cur = this.save.state.skills[sid] ?? 0;
        if (cur >= 3) return;
        const nextTier = SKILL_MAP[sid].tiers[cur as 0 | 1 | 2];
        const cost = nextTier.cost;
        if (getDpBalance(this.save.state) < cost) return;
        this.save.state.skills[sid] = (cur + 1) as 1 | 2 | 3;
        if (sid === 'biscuit' || sid === 'freeze' || sid === 'herring' || sid === 'hunch') {
          this.session.charges[sid] = Math.max(this.session.charges[sid], nextTier.charges ?? 1);
        }
        this.save.flush();
        this.audio.playSfx('stars.tick');
        this.renderSkillsModal();
      });
    });
  }

  private renderPauseModal(): void {
    const s = this.session;
    const st = this.save.state.settings;
    const dp = getDpBalance(this.save.state);
    const showRewarded = this.sdk.canShowRewardedButtons() && !s.usedRevealAd;

    this.modalHost.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card" style="max-width:520px;">
          <div class="modal-header">
            <h2 class="modal-title">📁 CASE FILE & PAUSE</h2>
            <button class="btn btn-gold" data-close="1">Resume</button>
          </div>

          <p style="font-size:13.5px;background:var(--panel-light);padding:10px 12px;border-radius:10px;">
            <strong>${s.caseDef.title}:</strong> ${s.caseDef.premise}
          </p>

          <div style="display:flex;flex-direction:column;gap:10px;margin:12px 0;">
            <label style="display:flex;justify-content:space-between;align-items:center;">
              <span>🎵 Music Volume</span>
              <input type="range" min="0" max="1" step="0.05" value="${st.musicVol}" data-vol="music" />
            </label>
            <label style="display:flex;justify-content:space-between;align-items:center;">
              <span>🔊 SFX Volume</span>
              <input type="range" min="0" max="1" step="0.05" value="${st.sfxVol}" data-vol="sfx" />
            </label>
            <label style="display:flex;justify-content:space-between;align-items:center;">
              <span>🔍 Nosy Lens Mode</span>
              <button class="btn" data-toggle-loupe-mode="1">${st.loupeMode === 'hold' ? 'Hold Space / RMB' : 'Click Toggle'}</button>
            </label>
            <label style="display:flex;justify-content:space-between;align-items:center;">
              <span>🧘 Reduced Motion</span>
              <button class="btn" data-toggle-motion="1">${st.reducedMotion ? 'ON' : 'OFF'}</button>
            </label>
          </div>

          <div style="border-top:2px solid rgba(255,255,255,0.12);padding-top:12px;display:flex;flex-direction:column;gap:8px;">
            <strong>Stuck on a clue?</strong>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${showRewarded ? `<button class="btn btn-gold" data-rewarded="reveal_clue">▶ Watch Video: Reveal 1 Clue</button>` : ''}
              <button class="btn btn-teal" data-dp-reveal="1" ${dp >= 60 ? '' : 'disabled'}>💰 Spend 60 DP (Reveal 1 Clue)</button>
            </div>
            ${this.sdk.portal === 'crazygames' && !this.sdk.adsOff && this.sdk.adblock ? '<div class="rewarded-note">Video bonuses unavailable</div>' : ''}
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;">
            <button class="btn" data-open-hq="1">🗺️ Case Map</button>
            <button class="btn" data-open-skills="1">⚡ Skills</button>
            <button class="btn btn-red" data-restart="1">🔄 Restart Case</button>
          </div>
        </div>
      </div>
    `;

    this.modalHost.querySelector('[data-close]')?.addEventListener('click', () => this.closeOverlay());
    this.modalHost.querySelector('[data-open-hq]')?.addEventListener('click', () => this.openOverlay('hq'));
    this.modalHost.querySelector('[data-open-skills]')?.addEventListener('click', () => this.openOverlay('skills'));
    this.modalHost.querySelector('[data-restart]')?.addEventListener('click', async () => {
      await this.loadCase(s.caseDef.id, s.difficulty, s.daily);
      this.sdk.gameplayStart();
    });

    this.modalHost.querySelector<HTMLInputElement>('[data-vol="music"]')?.addEventListener('input', (e) => {
      st.musicVol = Number((e.target as HTMLInputElement).value);
      this.audio.setVolumes(st.musicVol, st.sfxVol);
      this.save.flush();
    });
    this.modalHost.querySelector<HTMLInputElement>('[data-vol="sfx"]')?.addEventListener('input', (e) => {
      st.sfxVol = Number((e.target as HTMLInputElement).value);
      this.audio.setVolumes(st.musicVol, st.sfxVol);
      this.save.flush();
    });
    this.modalHost.querySelector('[data-toggle-loupe-mode]')?.addEventListener('click', () => {
      st.loupeMode = st.loupeMode === 'hold' ? 'toggle' : 'hold';
      this.save.flush();
      this.renderPauseModal();
    });
    this.modalHost.querySelector('[data-toggle-motion]')?.addEventListener('click', () => {
      st.reducedMotion = !st.reducedMotion;
      this.camera.reducedMotion = st.reducedMotion;
      this.save.flush();
      this.renderPauseModal();
    });

    const revealOneClue = () => {
      const target = s.entities.find((e) => e.kind === 'clue' && !e.found);
      if (!target) return;
      s.usedRevealHint = true;
      this.closeOverlay();
      this.camera.focusWorld(target.x, target.y, Math.max(this.camera.minZoom * 1.6, 0.75), 0.55);
      s.biscuitHint = { x: target.x, y: target.y, radius: 140, timer: 6.5 };
      if (target.tool === 'uv') s.uvActive = true;
      this.showSpeech(`CLUE REVEALED: Look inside the golden circle for "${target.name}"!`, 4.0);
      this.renderHud();
    };

    this.modalHost.querySelector('[data-rewarded="reveal_clue"]')?.addEventListener('click', async () => {
      const res = await this.sdk.requestAd('rewarded', this.adHooks());
      if (res.ok) {
        s.usedRevealAd = true;
        revealOneClue();
      } else {
        this.renderPauseModal();
      }
    });
    this.modalHost.querySelector('[data-dp-reveal]')?.addEventListener('click', () => {
      if (getDpBalance(this.save.state) < 60) return;
      this.save.state.consumableSpends += 60;
      this.save.flush();
      revealOneClue();
    });
  }

  private renderLockerModal(): void {
    const s = this.session;
    const dp = getDpBalance(this.save.state);
    const showRewarded = this.sdk.canShowRewardedButtons() && !s.usedRefillAd;

    this.modalHost.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card" style="max-width:460px;text-align:center;">
          <h2 class="modal-title">🧰 GADGET LOCKER</h2>
          <p>Out of charges! Tip: tapping funny <strong>Wild Gags</strong> in the scene refills +1 charge for FREE!</p>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-top:12px;">
            ${showRewarded ? `<button class="btn btn-gold" data-rewarded="refill">▶ Watch Video: Refill All Gadgets</button>` : ''}
            <button class="btn btn-teal" data-dp-refill="1" ${dp >= 60 ? '' : 'disabled'}>💰 Spend 60 DP (Refill All)</button>
            <button class="btn" data-close="1">Back to Scene</button>
          </div>
          ${this.sdk.portal === 'crazygames' && !this.sdk.adsOff && this.sdk.adblock ? '<div class="rewarded-note" style="margin-top:8px;">Video bonuses unavailable</div>' : ''}
        </div>
      </div>
    `;

    const refillAll = () => {
      s.charges.biscuit += 2;
      if ((this.save.state.skills.freeze || 0) > 0) s.charges.freeze += 1;
      if ((this.save.state.skills.herring || 0) > 0) s.charges.herring += 1;
      this.closeOverlay();
      this.audio.playSfx('stars.tick');
      this.showSpeech('Gadgets refilled and ready!', 2.4);
    };

    this.modalHost.querySelector('[data-close]')?.addEventListener('click', () => this.closeOverlay());
    this.modalHost.querySelector('[data-rewarded="refill"]')?.addEventListener('click', async () => {
      const res = await this.sdk.requestAd('rewarded', this.adHooks());
      if (res.ok) {
        s.usedRefillAd = true;
        refillAll();
      } else {
        this.renderLockerModal();
      }
    });
    this.modalHost.querySelector('[data-dp-refill]')?.addEventListener('click', () => {
      if (getDpBalance(this.save.state) < 60) return;
      this.save.state.consumableSpends += 60;
      this.save.flush();
      refillAll();
    });
  }

  private adHooks() {
    return {
      block: () => {
        this.adCurtain.style.display = 'flex';
      },
      unblock: () => {
        this.adCurtain.style.display = 'none';
      },
      setAdMuted: (m: boolean) => {
        this.audio.setAdMuted(m);
      },
    };
  }

  private toggleMute(): void {
    this.save.state.settings.muted = !this.save.state.settings.muted;
    this.audio.setUserMuted(this.save.state.settings.muted);
    this.save.flush();
    this.renderHud();
  }

  private ensureCaseProgress(cid: string) {
    if (!this.save.state.cases[cid]) {
      this.save.state.cases[cid] = {
        solved: {},
        stars: {},
        bestTimeMs: {},
        gagsFound: [],
        gusSpotted: false,
        badges: [],
      };
    }
    return this.save.state.cases[cid];
  }

  private renderHud(): void {
    if (!this.session) return;
    const s = this.session;
    const c = s.caseDef;
    const diff = DIFFICULTIES[s.difficulty];
    const req = this.getRequiredCount();
    const canAccuse = s.foundClueIds.size >= Math.min(6, req);
    const pipImg = s.combo >= 2 ? 'shared/pip_shocked.webp' : 'shared/pip_eureka.webp';

    const timerHtml =
      s.timeLeftS !== null
        ? `<div class="stat-pill ${s.timeLeftS <= 30 ? 'timer-low' : ''}">⏱ ${Math.floor(s.timeLeftS / 60)}:${String(Math.floor(s.timeLeftS % 60)).padStart(2, '0')}</div>`
        : '';

    const comboHtml =
      s.combo >= 2 ? `<div class="stat-pill combo-hot">🔥 ×${(1 + 0.15 * (s.combo - 1)).toFixed(1)}</div>` : '';

    this.hudTop.innerHTML = `
      <div class="hud-group">
        <div class="pip-badge">
          <img class="pip-avatar ${s.combo >= 2 ? 'eureka' : ''}" src="./${pipImg}" alt="Pip Peppercorn" />
          <div class="case-meta">
            <span class="case-title-pill">#${c.index} ${c.title}</span>
            <span class="case-sub-pill">${diff.name} · 🔎 ${s.foundClueIds.size}/${c.clues.length} Clues · 🎭 ${s.gagsTappedThisRun.size}/3 Gags</span>
          </div>
        </div>
        ${timerHtml}
        ${comboHtml}
      </div>
      <div class="hud-group">
        <button class="btn ${canAccuse ? 'btn-red' : 'btn-gold'}" data-board-btn="1">
          📌 ${canAccuse ? 'ACCUSE!' : `Board (${s.foundClueIds.size}/${Math.min(6, req)})`}
        </button>
        <button class="btn btn-icon" data-hq-btn="1" title="Case Map">🗺️</button>
        <button class="btn btn-icon" data-skills-btn="1" title="Skills">⚡</button>
        <button class="btn btn-icon" data-mute-btn="1" title="Mute Audio">${this.save.state.settings.muted ? '🔇' : '🔊'}</button>
        <button class="btn btn-icon" data-pause-btn="1" title="Pause (P)">⏸️</button>
      </div>
    `;

    this.hudTop.querySelector('[data-board-btn]')?.addEventListener('click', () => this.openOverlay('board'));
    this.hudTop.querySelector('[data-hq-btn]')?.addEventListener('click', () => this.openOverlay('hq'));
    this.hudTop.querySelector('[data-skills-btn]')?.addEventListener('click', () => this.openOverlay('skills'));
    this.hudTop.querySelector('[data-mute-btn]')?.addEventListener('click', () => this.toggleMute());
    this.hudTop.querySelector('[data-pause-btn]')?.addEventListener('click', () => this.openOverlay('pause'));

    const freezeUnlocked = (this.save.state.skills.freeze || 0) > 0;
    const herringUnlocked = (this.save.state.skills.herring || 0) > 0;

    const cluesHtml = c.clues
      .map((cl) => {
        const found = s.foundClueIds.has(cl.id);
        const isSil = diff.clueDisplay === 'silhouette' && !found;
        const isRid = diff.clueDisplay === 'riddle' && !found;
        const label = isRid ? cl.riddle : isSil ? '???' : cl.name;
        const iconSrc = cl.tool === 'uv' ? 'shared/pip_shocked.webp' : cl.placement.spriteKey;
        return `
          <div class="clue-chip ${found ? 'found' : ''} ${isSil ? 'silhouette' : ''}" title="${cl.riddle}">
            ${isRid ? '' : `<img src="./${iconSrc}" alt="" />`}
            <span>${label}</span>
            <span class="tool-tag ${cl.tool}">${cl.tool}</span>
          </div>
        `;
      })
      .join('');

    this.hudBottom.innerHTML = `
      <div class="hud-bottom-row">
        <div class="gadget-bar">
          <button class="gadget-btn ${s.loupeActive ? 'active' : ''}" data-g="loupe">
            🔍 Nosy Lens <span class="hotkey">Space</span>
          </button>
          <button class="gadget-btn ${s.uvActive ? 'active-uv' : ''}" data-g="uv">
            🔦 UV Lamp <span class="hotkey">U</span>
          </button>
          <button class="gadget-btn" data-g="biscuit">
            🐶 Biscuit <span class="charge-pill">${s.charges.biscuit}</span> <span class="hotkey">B</span>
          </button>
          ${
            freezeUnlocked
              ? `<button class="gadget-btn ${s.freezeTimer > 0 ? 'active' : ''}" data-g="freeze">📸 Freeze <span class="charge-pill">${s.charges.freeze}</span> <span class="hotkey">F</span></button>`
              : ''
          }
          ${
            herringUnlocked
              ? `<button class="gadget-btn ${s.herringTimer > 0 ? 'active' : ''}" data-g="herring">🐟 Herring <span class="charge-pill">${s.charges.herring}</span> <span class="hotkey">R</span></button>`
              : ''
          }
        </div>
        <div class="stat-pill">💰 ${getDpBalance(this.save.state)} DP</div>
      </div>
      <div class="clue-tray">${cluesHtml}</div>
    `;

    this.hudBottom.querySelector('[data-g="loupe"]')?.addEventListener('click', () => {
      this.ensureAudioStarted();
      s.loupeToggleOn = !s.loupeToggleOn;
      this.setLoupeActive(s.loupeToggleOn);
    });
    this.hudBottom.querySelector('[data-g="uv"]')?.addEventListener('click', () => this.toggleUv());
    this.hudBottom.querySelector('[data-g="biscuit"]')?.addEventListener('click', () => this.triggerBiscuitSkill());
    this.hudBottom.querySelector('[data-g="freeze"]')?.addEventListener('click', () => this.triggerFreezeSkill());
    this.hudBottom.querySelector('[data-g="herring"]')?.addEventListener('click', () => this.triggerHerringSkill());
  }

  // --- Main Fixed-Step Simulation & Render Loop ---

  private loop = (nowMs: number): void => {
    const dt = Math.min(0.05, Math.max(0, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;
    this.step(dt);
    this.renderFrame();
    this.rafId = requestAnimationFrame(this.loop);
  };

  public step(dt: number): void {
    this.totalTime += dt;
    const s = this.session;
    if (!s) return;

    // Keyboard WASD / Arrow camera pan
    if (this.overlay === 'none') {
      const panSpd = 640 * dt;
      if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) this.camera.panByScreenDelta(panSpd, 0);
      if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) this.camera.panByScreenDelta(-panSpd, 0);
      if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) this.camera.panByScreenDelta(0, panSpd);
      if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) this.camera.panByScreenDelta(0, -panSpd);
    }

    if (this.overlay === 'none') {
      s.elapsedS += dt;
      this.save.state.stats.playtimeS += dt;

      if (s.timeLeftS !== null && s.freezeTimer <= 0) {
        const prevSec = Math.ceil(s.timeLeftS);
        s.timeLeftS = Math.max(0, s.timeLeftS - dt);
        if (Math.ceil(s.timeLeftS) !== prevSec) {
          this.renderHud();
        }
        if (s.timeLeftS <= 0) {
          this.audio.playSfx('stg.wrong', { duckDb: 6 });
          this.openOverlay('failed');
        }
      }

      if (s.comboTimer > 0) {
        s.comboTimer = Math.max(0, s.comboTimer - dt);
        if (s.comboTimer === 0 && s.combo > 0) {
          s.combo = 0;
          this.renderHud();
        }
      }

      if (s.freezeTimer > 0) {
        s.freezeTimer = Math.max(0, s.freezeTimer - dt);
        if (s.freezeTimer === 0) {
          this.audio.setMusicFreezeRate(false);
          this.renderHud();
        }
      }

      if (s.herringTimer > 0) s.herringTimer = Math.max(0, s.herringTimer - dt);
      if (s.dizzyTimer > 0) s.dizzyTimer = Math.max(0, s.dizzyTimer - dt);
      if (s.biscuitHint) {
        s.biscuitHint.timer -= dt;
        if (s.biscuitHint.timer <= 0) s.biscuitHint = null;
      }

      s.cooldowns.biscuit = Math.max(0, s.cooldowns.biscuit - dt);
      s.cooldowns.freeze = Math.max(0, s.cooldowns.freeze - dt);
      s.cooldowns.herring = Math.max(0, s.cooldowns.herring - dt);

      // Daily Chaos Tiny Tremors
      if (s.daily?.modifier === 'earthquake' && !this.camera.reducedMotion && Math.sin(this.totalTime * 0.8) > 0.985) {
        this.camera.triggerShake(4, 0.25);
      }
    }

    // Speech banner timer
    if (this.speechTimer > 0) {
      this.speechTimer -= dt;
      if (this.speechTimer <= 0) {
        this.speechBanner.classList.remove('visible');
      }
    }

    // Entity spring wobble & gag animations
    for (const e of s.entities) {
      if (e.wobbleAmp > 0.001) {
        e.wobblePhase += dt * 28;
        e.wobbleAmp *= Math.exp(-dt * 6);
      }
      if (e.gagAnimTimer > 0) {
        e.gagAnimTimer = Math.max(0, e.gagAnimTimer - dt * 1.1);
      }
    }

    this.camera.update(dt, this.totalTime);
    this.renderer.stepParticles(dt);
  }

  public renderFrame(): void {
    const s = this.session;
    if (!s) return;
    const view = this.camera.getView(this.totalTime, this.renderer.mode === 'webgl2');
    const loupe = this.getLoupeSpec();

    let tutorialPulseId: string | undefined;
    if (!this.save.state.tutorial.done && s.caseDef.index === 1 && s.foundClueIds.size === 0) {
      tutorialPulseId = 'c1_k_01';
    }

    const fx: RenderFXState = {
      time: this.totalTime,
      introProgress: this.camera.introProgress,
      uvActive: s.uvActive,
      uvX: this.pointerX,
      uvY: this.pointerY,
      uvRadius: this.getUvRadius(),
      loupeActive: s.loupeActive,
      loupeX: this.pointerX,
      loupeY: this.pointerY,
      loupeRadius: loupe.radius,
      loupeZoom: loupe.zoom,
      loupeGlint: loupe.glint,
      freezeTimer: s.freezeTimer,
      herringTimer: s.herringTimer,
      biscuitHint: s.biscuitHint,
      lightsOut: s.daily?.modifier === 'lights_out',
      discoFever: s.daily?.modifier === 'disco_fever',
      collarMode: s.collarMode,
      collarTargetId: s.caseDef.culpritId,
      collarSpotlight: DIFFICULTIES[s.difficulty].collarHint === 'spotlight',
      tutorialPulseId,
      dizzyTimer: s.dizzyTimer,
      showShadows: this.showShadows,
      debugOverlay: this.debugOverlay,
      customCursor: this.customCursor,
    };

    this.renderer.render(view, s.caseDef, s.entities, this.assets, fx);
  }

  // --- Deterministic QA & Video Capture API (tree-shaken when VITE_QA=0 & capture=0) ---
  private exposeQaApi(): void {
    (window as unknown as Record<string, unknown>).__QA__ = {
      ready: () => Boolean(this.session),
      rendererMode: () => this.renderer.mode,
      caseId: () => this.session.caseDef.id,
      overlay: () => this.overlay,
      loadCase: async (cid: string, mode: Difficulty = 'rookie') => {
        await this.loadCase(cid, mode);
        this.renderFrame();
      },
      targets: () => {
        const view = this.camera.getView(this.totalTime, this.renderer.mode === 'webgl2');
        return this.session.entities.map((e) => {
          const tr = computeSpriteScreenTransform(view, e.x, e.y, e.worldW, e.worldH, e.depth, e.rot, e.flipX, e.scaleMul);
          return {
            id: e.id,
            kind: e.kind,
            tool: e.tool,
            found: e.found,
            hidden: Boolean(e.hidden),
            world: { x: e.x, y: e.y, w: e.worldW, h: e.worldH },
            screen: tr,
          };
        });
      },
      setCamera: (cx: number, cy: number, zoom?: number) => {
        this.camera.cx = cx;
        this.camera.cy = cy;
        if (zoom) this.camera.zoom = zoom;
        this.camera.clampPosition();
        this.renderFrame();
      },
      setPointer: (sx: number, sy: number, clicking = false) => {
        this.pointerX = sx;
        this.pointerY = sy;
        if (this.captureMode) this.customCursor = { x: sx, y: sy, clicking };
        this.renderFrame();
      },
      setLoupe: (on: boolean) => {
        this.session.loupeToggleOn = on;
        this.setLoupeActive(on);
        this.renderFrame();
      },
      setUv: (on: boolean) => {
        this.session.uvActive = on;
        this.renderHud();
        this.renderFrame();
      },
      tapScreen: (sx: number, sy: number, isTouch = false) => {
        this.pointerX = sx;
        this.pointerY = sy;
        const r = this.handleSceneTap(sx, sy, isTouch);
        this.renderFrame();
        return r;
      },
      setHidden: (id: string, hidden: boolean) => {
        const e = this.session.entities.find((x) => x.id === id);
        if (e) e.hidden = hidden;
        this.renderFrame();
      },
      setShadows: (on: boolean) => {
        this.showShadows = on;
        this.renderFrame();
      },
      debugOverlay: (on: boolean) => {
        this.debugOverlay = on;
        this.renderFrame();
      },
      setTilt: (tx: number, ty: number) => {
        this.camera.forceZeroTilt = false;
        this.camera.tx = tx;
        this.camera.ty = ty;
        this.renderFrame();
      },
      advance: (ms: number) => {
        this.step(ms / 1000);
        this.renderFrame();
      },
      openOverlay: (kind: OverlayKind) => {
        this.openOverlay(kind);
        this.renderFrame();
      },
      closeOverlay: () => {
        this.closeOverlay();
        this.renderFrame();
      },
      solveCurrentCaseQuick: () => {
        // Selects right suspect/how/why on board and enters Collar
        const c = this.session.caseDef;
        for (const cl of c.clues) {
          this.session.foundClueIds.add(cl.id);
          const ent = this.session.entities.find((e) => e.id === cl.id);
          if (ent) ent.found = true;
        }
        if (c.id === 'c06') {
          this.session.gusUnlockedInCase6 = true;
          const gus = this.session.entities.find((e) => e.id === 'c6_s_d');
          if (gus) gus.hidden = false;
        }
        this.session.selectedSuspectId = c.culpritId;
        this.session.selectedHowId = c.deductionHowOptions.find((o) => o.correct)?.id ?? null;
        this.session.selectedWhyId = c.deductionWhyOptions.find((o) => o.correct)?.id ?? null;
        this.submitAccusation();
        this.renderFrame();
      },
      triggerVisualStamp: (mode: 'busted' | 'stars') => {
        const slam = document.createElement('div');
        slam.className = 'busted-slam';
        slam.innerHTML =
          mode === 'stars'
            ? `<div class="busted-stamp-box" style="font-size:86px;border-color:#FFC533;color:#FFC533;background:rgba(42,27,61,0.92);">★★★</div>`
            : `<div class="busted-stamp-box">BUSTED!</div>`;
        document.body.appendChild(slam);
      },
      hideHudForVideo: (hide: boolean) => {
        this.hudTop.style.display = hide ? 'none' : '';
        this.hudBottom.style.display = hide ? 'none' : '';
        this.speechBanner.style.display = hide ? 'none' : '';
      },
      startAudioCaptureLog: () => {
        this.audio.captureStartMs = performance.now();
        this.audio.eventLog = [];
      },
      audioLog: () => this.audio.eventLog,
      sdkLog: () => this.sdk.sdkLog,
      masterGain: () => this.audio.getMasterGainValue(),
      dpBalance: () => getDpBalance(this.save.state),
      foundCount: () => this.session.foundClueIds.size,
      toScreen: (wx: number, wy: number, d = 0.5) => toScreen(this.camera.getView(this.totalTime, this.renderer.mode === 'webgl2'), wx, wy, d),
    };
  }
}
