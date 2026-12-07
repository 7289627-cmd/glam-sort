import manifest from './manifest.generated.json';

export interface LoggedAudioEvent {
  t: number; // ms since capture start
  slot: string;
  pan?: number;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private musicDuck: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private ambBus: GainNode | null = null;

  private buffers = new Map<string, AudioBuffer>();
  private loading = new Map<string, Promise<AudioBuffer | null>>();

  private stemNodes: {
    id: string;
    src: AudioBufferSourceNode;
    gain: GainNode;
  }[] = [];
  private musicStarted = false;
  private currentAmb: { slot: string; src: AudioBufferSourceNode; gain: GainNode } | null = null;

  private userMuted = false;
  private portalMuted = false;
  private adMuted = false;
  private musicVol = 0.72;
  private sfxVol = 0.9;
  private lastPlayedAt = new Map<string, number>();

  public eventLog: LoggedAudioEvent[] = [];
  public captureStartMs = 0;

  public unlock(): void {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.effectiveMasterGain();

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 3;
      comp.knee.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.25;

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicVol;
      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 20000;
      this.musicFilter.Q.value = 0.85;
      this.musicDuck = this.ctx.createGain();
      this.musicDuck.gain.value = 1;

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = this.sfxVol;

      this.ambBus = this.ctx.createGain();
      this.ambBus.gain.value = this.musicVol * 0.45;

      this.musicBus.connect(this.musicFilter);
      this.musicFilter.connect(this.musicDuck);
      this.musicDuck.connect(comp);
      this.sfxBus.connect(comp);
      this.ambBus.connect(comp);
      comp.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    // Silent iOS unlock pulse
    try {
      const b = this.ctx.createBuffer(1, 1, 22050);
      const s = this.ctx.createBufferSource();
      s.buffer = b;
      s.connect(this.ctx.destination);
      s.start(0);
    } catch {}
  }

  private effectiveMasterGain(): number {
    return this.userMuted || this.portalMuted || this.adMuted ? 0 : 1;
  }

  private applyMaster(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.effectiveMasterGain(), now, 0.025);
  }

  public setUserMuted(m: boolean): void {
    this.userMuted = m;
    this.applyMaster();
  }

  public setPortalMuted(m: boolean): void {
    this.portalMuted = m;
    this.applyMaster();
  }

  public setAdMuted(m: boolean): void {
    this.adMuted = m;
    this.applyMaster();
  }

  public setVolumes(musicVol: number, sfxVol: number): void {
    this.musicVol = Math.max(0, Math.min(1, musicVol));
    this.sfxVol = Math.max(0, Math.min(1, sfxVol));
    if (this.ctx && this.musicBus && this.sfxBus && this.ambBus) {
      const now = this.ctx.currentTime;
      this.musicBus.gain.setTargetAtTime(this.musicVol, now, 0.05);
      this.sfxBus.gain.setTargetAtTime(this.sfxVol, now, 0.05);
      this.ambBus.gain.setTargetAtTime(this.musicVol * 0.45, now, 0.05);
    }
  }

  public suspend(): void {
    this.ctx?.suspend().catch(() => {});
  }

  public resume(): void {
    if (!this.adMuted && !this.portalMuted) {
      this.ctx?.resume().catch(() => {});
    }
  }

  public getMasterGainValue(): number {
    return this.effectiveMasterGain();
  }

  private async loadBuffer(relPath: string): Promise<AudioBuffer | null> {
    if (this.buffers.has(relPath)) return this.buffers.get(relPath)!;
    if (this.loading.has(relPath)) return this.loading.get(relPath)!;
    const p = (async () => {
      try {
        const res = await fetch(`./${relPath}`);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        if (!this.ctx) this.unlock();
        if (!this.ctx) return null;
        const decoded = await this.ctx.decodeAudioData(arr);
        this.buffers.set(relPath, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.loading.delete(relPath);
      }
    })();
    this.loading.set(relPath, p);
    return p;
  }

  public async preloadCoreSfx(): Promise<void> {
    const core = ['ui.tap', 'clue.found', 'board.pin', 'misclick.soft', 'decoy.quip'];
    await Promise.all(
      core.map((k) => {
        const rel = (manifest.sfx as Record<string, string>)[k];
        return rel ? this.loadBuffer(rel) : Promise.resolve(null);
      })
    );
  }

  public async startAdaptiveMusic(): Promise<void> {
    if (this.musicStarted) return;
    if (!this.ctx) this.unlock();
    if (!this.ctx || !this.musicBus) return;
    this.musicStarted = true;

    const stems = manifest.music.stems as Record<string, string>;
    const keys = ['sneaky_l0', 'sneaky_l1', 'sneaky_l2', 'sneaky_l3', 'sneaky_tension'];
    const loaded = await Promise.all(keys.map((k) => this.loadBuffer(stems[k])));
    if (!this.ctx || !this.musicBus) return;

    const startAt = this.ctx.currentTime + 0.06;
    const loopStart = manifest.music.preRollS;
    const loopEnd = manifest.music.preRollS + manifest.music.loopLenS;

    this.stemNodes = [];
    for (let i = 0; i < keys.length; i++) {
      const buf = loaded[i];
      if (!buf) continue;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.loopStart = Math.min(loopStart, Math.max(0, buf.duration - 0.5));
      src.loopEnd = Math.min(loopEnd, buf.duration);
      const gain = this.ctx.createGain();
      gain.gain.value = keys[i] === 'sneaky_l0' ? 0.85 : 0.0001;
      src.connect(gain);
      gain.connect(this.musicBus);
      src.start(startAt, src.loopStart);
      this.stemNodes.push({ id: keys[i], src, gain });
    }
  }

  public setMusicIntensity(cluesFound: number, comboStreak: number, tensionActive: boolean): void {
    if (!this.ctx || this.stemNodes.length === 0) return;
    const now = this.ctx.currentTime;
    const targets: Record<string, number> = {
      sneaky_l0: 0.88,
      sneaky_l1: cluesFound >= 2 || comboStreak >= 2 ? 0.72 : 0.0001,
      sneaky_l2: cluesFound >= 5 || comboStreak >= 3 ? 0.66 : 0.0001,
      sneaky_l3: cluesFound >= 8 || comboStreak >= 5 ? 0.62 : 0.0001,
      sneaky_tension: tensionActive ? 0.75 : 0.0001,
    };
    for (const st of this.stemNodes) {
      const g = targets[st.id] ?? 0.0001;
      st.gain.gain.setTargetAtTime(g, now, g > 0.05 ? 0.35 : 0.8);
    }
  }

  public setMusicMuffled(muffled: boolean): void {
    if (!this.ctx || !this.musicFilter) return;
    this.musicFilter.frequency.setTargetAtTime(muffled ? 2100 : 20000, this.ctx.currentTime, 0.08);
  }

  public setMusicFreezeRate(frozen: boolean): void {
    if (!this.ctx || this.stemNodes.length === 0) return;
    const now = this.ctx.currentTime;
    for (const st of this.stemNodes) {
      st.src.playbackRate.setTargetAtTime(frozen ? 0.42 : 1.0, now, frozen ? 0.16 : 0.12);
    }
  }

  public async setAmbience(ambSlot: string): Promise<void> {
    if (this.currentAmb?.slot === ambSlot) return;
    if (!this.ctx || !this.ambBus) return;
    const rel = (manifest.amb as Record<string, string>)[ambSlot];
    if (!rel) return;
    const buf = await this.loadBuffer(rel);
    if (!buf || !this.ctx || !this.ambBus) return;

    const now = this.ctx.currentTime;
    if (this.currentAmb) {
      const old = this.currentAmb;
      old.gain.gain.setTargetAtTime(0.0001, now, 0.25);
      setTimeout(() => {
        try { old.src.stop(); } catch {}
      }, 900);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.setTargetAtTime(0.55, now, 0.4);
    src.connect(gain);
    gain.connect(this.ambBus);
    src.start(now);
    this.currentAmb = { slot: ambSlot, src, gain };
  }

  public playSfx(slot: string, opts: { pan?: number; pitchMul?: number; gain?: number; duckDb?: number } = {}): void {
    const nowMs = performance.now();
    const last = this.lastPlayedAt.get(slot) ?? 0;
    if (nowMs - last < 45) return;
    this.lastPlayedAt.set(slot, nowMs);

    if (this.captureStartMs > 0) {
      this.eventLog.push({ t: Math.round(nowMs - this.captureStartMs), slot, pan: opts.pan });
    }

    const rel = (manifest.sfx as Record<string, string>)[slot];
    if (!rel) return;
    if (!this.ctx) this.unlock();
    if (!this.ctx || !this.sfxBus) return;

    const playBuf = (buf: AudioBuffer) => {
      if (!this.ctx || !this.sfxBus) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const jitter = 1 + (Math.random() - 0.5) * 0.06;
      src.playbackRate.value = (opts.pitchMul ?? 1) * jitter;

      const gain = this.ctx.createGain();
      gain.gain.value = opts.gain ?? 0.92;

      if (typeof opts.pan === 'number' && this.ctx.createStereoPanner) {
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = Math.max(-0.8, Math.min(0.8, opts.pan));
        src.connect(gain);
        gain.connect(panner);
        panner.connect(this.sfxBus);
      } else {
        src.connect(gain);
        gain.connect(this.sfxBus);
      }

      if (opts.duckDb && this.musicDuck) {
        const now = this.ctx.currentTime;
        const duckLinear = Math.pow(10, -Math.abs(opts.duckDb) / 20);
        this.musicDuck.gain.setTargetAtTime(duckLinear, now, 0.03);
        this.musicDuck.gain.setTargetAtTime(1.0, now + Math.min(1.6, buf.duration), 0.25);
      }
      src.start();
    };

    const cached = this.buffers.get(rel);
    if (cached) {
      playBuf(cached);
    } else {
      this.loadBuffer(rel).then((b) => {
        if (b) playBuf(b);
      });
    }
  }

  /** Zero-file synthesized formant gibberish voice for suspect interrogations & Pip quips. */
  public playVoiceSyllables(
    text: string,
    voice: { pitchHz: number; speed: number; timbre: 'saw' | 'square' | 'tri' | 'honk' }
  ): void {
    if (!this.ctx || !this.sfxBus || this.effectiveMasterGain() === 0) return;
    const count = Math.min(8, Math.max(3, Math.ceil(text.length / 9)));
    const now = this.ctx.currentTime;
    const step = Math.max(0.055, 0.095 / Math.max(0.5, voice.speed));

    for (let i = 0; i < count; i++) {
      const t0 = now + i * step;
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      osc.type = voice.timbre === 'honk' ? 'sawtooth' : voice.timbre === 'tri' ? 'triangle' : voice.timbre === 'square' ? 'square' : 'sawtooth';
      const questionLift = text.trim().endsWith('?') && i === count - 1 ? 1.24 : 1;
      const wobble = 0.92 + ((i * 37) % 17) * 0.012;
      osc.frequency.setValueAtTime(voice.pitchHz * wobble * questionLift, t0);

      filt.type = 'bandpass';
      const formants = [720, 1080, 1420, 880, 1250];
      filt.frequency.setValueAtTime(voice.timbre === 'honk' ? 920 : formants[i % formants.length], t0);
      filt.Q.value = voice.timbre === 'honk' ? 3.5 : 4.2;

      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.16, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + step * 0.82);

      osc.connect(filt);
      filt.connect(g);
      g.connect(this.sfxBus);
      osc.start(t0);
      osc.stop(t0 + step * 0.85);
    }
  }

  public getLoadedCount(): number {
    return this.buffers.size;
  }
}
