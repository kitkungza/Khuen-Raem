import { AUDIO_PATHS, AudioKey } from '../data/mediaManifest';
import { AudioSettings } from '../types/game';

const AMBIENT_HUM_FACTOR = 0.78;

const SFX_GAIN_SCALE: Partial<Record<AudioKey, number>> = {
  static: 0.42,
  tvGlitch: 0.85,
  tvNoise: 0.34,
  alert: 0.6,
  coffee: 0.75,
  breaker: 0.8,
  cameraTune: 0.72,
  footstep: 0.7,
  jumpscare: 0.9,
  jump01: 0.85,
  kontoodluk: 0.9,
  wangweng: 0.85,
  paper: 0.8,
  longgirlscream: 0.9,
  scream: 0.85,
  wind: 0.55,
};

class SoundManager {
  private ctx: AudioContext | null = null;
  private volumes: AudioSettings = { master: 0.75, sfx: 0.8, ambient: 0.5 };

  private ambientEl: HTMLAudioElement | null = null;
  private ambientOsc: OscillatorNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientRunning = false;

  private brokenNoiseEl: HTMLAudioElement | null = null;
  private brokenNoiseRunning = false;

  private glitchEl: HTMLAudioElement | null = null;
  private glitchRunning = false;

  private generatorEl: HTMLAudioElement | null = null;
  private generatorRunning = false;

  private paused = false;

  private fieldAmbientEl: HTMLAudioElement | null = null;
  private fieldAmbientRunning = false;

  private heartbeatEl: HTMLAudioElement | null = null;
  private heartbeatSrc: string | null = null;
  private heartbeatTimer: number | null = null;
  private heartbeatLevel: 0 | 1 | 2 | 3 = 0;

  private decodedBuffers = new Map<AudioKey, AudioBuffer>();
  private pendingDecodes = new Map<AudioKey, Promise<AudioBuffer | null>>();
  private activeSwitchSources: AudioBufferSourceNode[] = [];
  private activeFallbackSwitchEls: {
    el: HTMLAudioElement;
    timerId: number;
  }[] = [];
  private activeFootstepSources: AudioBufferSourceNode[] = [];
  private activeFootstepTimers: number[] = [];
  private activeFootstepEls: {
    el: HTMLAudioElement;
    timerId: number;
  }[] = [];
  private activeEerieSources: AudioBufferSourceNode[] = [];
  private activeEerieEls: {
    el: HTMLAudioElement;
    timerId: number;
  }[] = [];
  private phantomPanSide = 1;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx) {
      void this.loadAudioBuffer('static', ctx);
      void this.loadAudioBuffer('tvNoise', ctx);
      void this.loadAudioBuffer('footstep', ctx);
      void this.loadAudioBuffer('paper', ctx);
      void this.loadAudioBuffer('jumpscare', ctx);
      void this.loadAudioBuffer('longgirlscream', ctx);
    }
  }

  public preloadSfx(key: AudioKey): void {
    const ctx = this.ensureContext();
    if (ctx) {
      void this.loadAudioBuffer(key, ctx);
    }
  }

  public getVolumes(): AudioSettings {
    return { ...this.volumes };
  }

  private getHeartbeatVolume(level: 0 | 1 | 2 | 3): number {
    const mult = level >= 2 ? (level === 3 ? 1.0 : 0.95) : 0.72;
    return Math.min(1, this.volumes.master * this.volumes.sfx * mult);
  }

  public setVolumes(next: Partial<AudioSettings>): void {
    this.volumes = { ...this.volumes, ...next };
    const ambBase = this.volumes.master * this.volumes.ambient;

    if (this.ambientEl) {
      this.ambientEl.volume = Math.min(1, ambBase * AMBIENT_HUM_FACTOR);
    }
    if (this.brokenNoiseEl) {
      this.brokenNoiseEl.volume = Math.min(1, this.volumes.master * this.volumes.sfx * 0.55);
    }
    if (this.glitchEl) {
      this.glitchEl.volume = Math.min(
        1,
        this.volumes.master * this.volumes.sfx * (SFX_GAIN_SCALE.tvGlitch ?? 0.85)
      );
    }
    if (this.fieldAmbientEl) {
      this.fieldAmbientEl.volume = Math.min(1, ambBase * (SFX_GAIN_SCALE.wind ?? 0.55));
    }
    if (this.generatorEl) {
      this.generatorEl.volume = Math.min(1, ambBase * 0.28);
    }
    if (this.heartbeatEl) {
      this.heartbeatEl.volume = this.getHeartbeatVolume(this.heartbeatLevel);
    }
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(
        ambBase * 0.05,
        this.ctx.currentTime,
        0.1
      );
    }
  }

  public setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      this.ambientEl?.pause();
      this.brokenNoiseEl?.pause();
      this.glitchEl?.pause();
      this.generatorEl?.pause();
      this.fieldAmbientEl?.pause();
      this.heartbeatEl?.pause();
      this.stopFootsteps();
      if (this.ambientGain && this.ctx) {
        this.ambientGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
      return;
    }
    if (this.ambientRunning && this.ambientEl) {
      this.ambientEl.play().catch(() => undefined);
    }
    if (this.ambientGain && this.ctx && this.ambientRunning) {
      this.ambientGain.gain.setTargetAtTime(
        this.volumes.master * this.volumes.ambient * 0.05,
        this.ctx.currentTime,
        0.08
      );
    }
    if (this.brokenNoiseRunning && this.brokenNoiseEl) {
      this.brokenNoiseEl.play().catch(() => undefined);
    }
    if (this.glitchRunning && this.glitchEl) {
      this.glitchEl.play().catch(() => undefined);
    }
    if (this.generatorRunning && this.generatorEl) {
      this.generatorEl.play().catch(() => undefined);
    }
    if (this.fieldAmbientRunning && this.fieldAmbientEl) {
      this.fieldAmbientEl.play().catch(() => undefined);
    }
    if (this.heartbeatLevel > 0 && this.heartbeatEl) {
      this.heartbeatEl.play().catch(() => undefined);
    }
  }

  public setAmbientRunning(running: boolean): void {
    if (this.ambientRunning === running) return;
    this.ambientRunning = running;

    if (!running) {
      if (this.ambientEl) {
        this.ambientEl.pause();
      }
      if (this.ambientOsc) {
        try {
          this.ambientOsc.stop();
        } catch {
          // ignore
        }
        this.ambientOsc = null;
        this.ambientGain = null;
      }
      return;
    }

    const ambBase = this.volumes.master * this.volumes.ambient;

    // Primary CCTV room hum (CCTVsound.mp3)
    if (!this.ambientEl) {
      const el = new Audio(AUDIO_PATHS.ambient);
      el.loop = true;
      el.onerror = () => {
        if (this.ambientRunning) {
          this.startSynthAmbient();
        }
      };
      this.ambientEl = el;
    }
    this.ambientEl.volume = Math.min(1, ambBase * AMBIENT_HUM_FACTOR);
    this.ambientEl.play().catch(() => {
      if (this.ambientRunning) {
        this.startSynthAmbient();
      }
    });
  }

  public setBrokenNoiseRunning(running: boolean): void {
    if (this.brokenNoiseRunning === running) return;
    this.brokenNoiseRunning = running;

    if (!running) {
      if (this.brokenNoiseEl) {
        this.brokenNoiseEl.pause();
        this.brokenNoiseEl.currentTime = 0;
      }
      return;
    }

    if (!this.brokenNoiseEl) {
      const el = new Audio(AUDIO_PATHS.tvNoise);
      el.loop = true;
      this.brokenNoiseEl = el;
    }
    this.brokenNoiseEl.volume = Math.min(1, this.volumes.master * this.volumes.sfx * 0.55);
    this.brokenNoiseEl.play().catch(() => undefined);
  }

  public setGlitchRunning(running: boolean): void {
    if (this.glitchRunning === running) return;
    this.glitchRunning = running;

    if (!running) {
      if (this.glitchEl) {
        this.glitchEl.pause();
        this.glitchEl.currentTime = 0;
      }
      return;
    }

    if (!this.glitchEl) {
      const el = new Audio(AUDIO_PATHS.tvGlitch);
      el.loop = true;
      this.glitchEl = el;
    }
    this.glitchEl.currentTime = 0;
    this.glitchEl.volume = Math.min(
      1,
      this.volumes.master * this.volumes.sfx * (SFX_GAIN_SCALE.tvGlitch ?? 0.85)
    );
    this.glitchEl.play().catch(() => undefined);
  }

  public setGeneratorRunning(running: boolean): void {
    if (this.generatorRunning === running) return;
    this.generatorRunning = running;

    if (!running) {
      if (this.generatorEl) {
        this.generatorEl.pause();
        this.generatorEl.currentTime = 0;
      }
      return;
    }

    if (!this.generatorEl) {
      const el = new Audio(AUDIO_PATHS.generator);
      el.loop = true;
      this.generatorEl = el;
    }
    this.generatorEl.volume = Math.min(
      1,
      this.volumes.master * this.volumes.ambient * 0.28
    );
    if (!this.paused) {
      this.generatorEl.play().catch(() => undefined);
    }
  }

  public setFieldAmbientRunning(running: boolean): void {
    if (this.fieldAmbientRunning === running) return;
    this.fieldAmbientRunning = running;

    if (!running) {
      if (this.fieldAmbientEl) {
        this.fieldAmbientEl.pause();
        this.fieldAmbientEl.currentTime = 0;
      }
      return;
    }

    if (!this.fieldAmbientEl) {
      const el = new Audio(AUDIO_PATHS.wind);
      el.loop = true;
      this.fieldAmbientEl = el;
    }
    const ambBase = this.volumes.master * this.volumes.ambient;
    this.fieldAmbientEl.volume = Math.min(1, ambBase * (SFX_GAIN_SCALE.wind ?? 0.55));
    this.fieldAmbientEl.play().catch(() => undefined);
  }

  public preloadFieldCues(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    void this.loadAudioBuffer('footstep', ctx);
    void this.loadAudioBuffer('knock', ctx);
    void this.loadAudioBuffer('wangweng', ctx);
    void this.loadAudioBuffer('kontoodluk', ctx);
  }

  public stopFieldCues(): void {
    for (const src of this.activeEerieSources) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    this.activeEerieSources = [];

    for (const entry of this.activeEerieEls) {
      window.clearInterval(entry.timerId);
      try {
        entry.el.pause();
        entry.el.currentTime = 0;
      } catch {
        // ignore
      }
    }
    this.activeEerieEls = [];
  }

  private playSpatialCueBuffer(
    key: AudioKey,
    peakVol: number,
    durationSec: number,
    cutoffHz: number,
    pan: number
  ): void {
    const ctx = this.ensureContext();
    const buf = this.decodedBuffers.get(key);

    if (ctx && ctx.state === 'running' && buf) {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoffHz;
      filter.Q.value = 0.65;

      const gain = ctx.createGain();
      const safePeak = Math.max(0.004, Math.min(1, peakVol));
      const fadeIn = Math.min(0.24, durationSec * 0.25);
      const fadeOutStart = Math.max(now + fadeIn, now + durationSec * 0.55);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(safePeak, now + fadeIn);
      gain.gain.setValueAtTime(safePeak, fadeOutStart);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

      src.connect(filter);
      if (typeof ctx.createStereoPanner === 'function' && pan !== 0) {
        const panner = ctx.createStereoPanner();
        panner.pan.value = Math.max(-1, Math.min(1, pan));
        filter.connect(panner);
        panner.connect(gain);
      } else {
        filter.connect(gain);
      }
      gain.connect(ctx.destination);

      src.onended = () => {
        this.activeEerieSources = this.activeEerieSources.filter((item) => item !== src);
      };
      this.activeEerieSources.push(src);
      src.start(now, 0, Math.min(buf.duration, durationSec + 0.05));
      return;
    }

    if (ctx) {
      void this.loadAudioBuffer(key, ctx);
    }

    const el = new Audio(AUDIO_PATHS[key]);
    const startVol = Math.min(1, peakVol);
    el.volume = startVol;
    const durationMs = Math.round(durationSec * 1000);
    const stepMs = 60;
    const steps = Math.max(1, Math.floor(durationMs / stepMs));
    let tick = 0;

    const timerId = window.setInterval(() => {
      tick += 1;
      const ratio = Math.max(0, 1 - tick / steps);
      el.volume = Math.min(1, startVol * ratio);
      if (tick >= steps) {
        window.clearInterval(timerId);
        el.pause();
        this.activeEerieEls = this.activeEerieEls.filter((e) => e.el !== el);
      }
    }, stepMs);

    this.activeEerieEls.push({ el, timerId });
    el.onerror = () => {
      window.clearInterval(timerId);
      this.playSynthSfx(key, peakVol);
    };
    el.play().catch(() => {
      window.clearInterval(timerId);
      this.playSynthSfx(key, peakVol);
    });
  }

  /**
   * Plays a subtle, directional eerie sound cue (distant knocks, faint behind-you
   * footsteps, or muffled hallway resonance) without loud jumpscare screams.
   */
  public playFieldEerieCue(inMinigame: boolean): void {
    const rawVol = this.volumes.master * this.volumes.sfx;
    if (rawVol <= 0.005 || typeof window === 'undefined') return;

    this.phantomPanSide = -this.phantomPanSide;
    const pan = this.phantomPanSide * (0.45 + Math.random() * 0.3);
    const roll = Math.random();

    if (roll < 0.35) {
      this.playPhantomFootstep();
    } else if (roll < 0.65) {
      this.playSpatialCueBuffer(
        'knock',
        rawVol * (inMinigame ? 0.3 : 0.24),
        1.35,
        1150,
        pan
      );
    } else if (roll < 0.87) {
      this.playSpatialCueBuffer(
        'wangweng',
        rawVol * (inMinigame ? 0.24 : 0.19),
        2.1,
        1250,
        pan
      );
    } else {
      this.playSpatialCueBuffer('kontoodluk', rawVol * 0.16, 1.6, 920, pan);
    }
  }

  private startSynthAmbient(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.ambientOsc) return;
    try {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.value = 58;
      filter.type = 'lowpass';
      filter.frequency.value = 140;

      gain.gain.value = this.volumes.master * this.volumes.ambient * 0.05;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start();

      this.ambientOsc = osc;
      this.ambientGain = gain;
    } catch {
      // ignore audio context restrictions
    }
  }

  public setHeartbeatLevel(level: 0 | 1 | 2 | 3): void {
    if (this.heartbeatLevel === level) return;
    this.heartbeatLevel = level;
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.heartbeatEl) {
      this.heartbeatEl.pause();
    }
    if (level === 0 || typeof window === 'undefined') return;

    const targetSrc = level >= 2 ? AUDIO_PATHS.heartbeatFast : AUDIO_PATHS.heartbeat;
    const startSynthFallback = () => {
      if (this.heartbeatLevel !== level || this.heartbeatTimer !== null) return;
      const intervalMs = level === 3 ? 480 : level === 2 ? 700 : 960;
      this.playHeartbeatThump();
      this.heartbeatTimer = window.setInterval(() => {
        this.playHeartbeatThump();
      }, intervalMs);
    };

    if (!this.heartbeatEl || this.heartbeatSrc !== targetSrc) {
      const el = new Audio(targetSrc);
      el.loop = true;
      el.onerror = startSynthFallback;
      this.heartbeatEl = el;
      this.heartbeatSrc = targetSrc;
    }
    this.heartbeatEl.volume = this.getHeartbeatVolume(level);
    this.heartbeatEl.play().catch(startSynthFallback);
  }

  private playHeartbeatThump(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const vol = this.volumes.master * this.volumes.sfx * 0.36;
    if (vol <= 0.005) return;

    const now = ctx.currentTime;
    [0, 0.16].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 64 : 52, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.14);

      gain.gain.setValueAtTime(vol * (idx === 0 ? 1 : 0.72), now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.17);
    });
  }

  private loadAudioBuffer(key: AudioKey, ctx: AudioContext): Promise<AudioBuffer | null> {
    const cached = this.decodedBuffers.get(key);
    if (cached) return Promise.resolve(cached);

    const inflight = this.pendingDecodes.get(key);
    if (inflight) return inflight;

    const promise = fetch(AUDIO_PATHS[key])
      .then((res) => {
        if (!res.ok) throw new Error('Audio fetch failed');
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.decodedBuffers.set(key, decoded);
        this.pendingDecodes.delete(key);
        return decoded;
      })
      .catch(() => {
        this.pendingDecodes.delete(key);
        return null;
      });

    this.pendingDecodes.set(key, promise);
    return promise;
  }

  private stopActiveStaticLayers(): void {
    for (const src of this.activeSwitchSources) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    this.activeSwitchSources = [];

    for (const entry of this.activeFallbackSwitchEls) {
      window.clearInterval(entry.timerId);
      try {
        entry.el.pause();
        entry.el.currentTime = 0;
      } catch {
        // ignore
      }
    }
    this.activeFallbackSwitchEls = [];
  }

  private playBufferLayer(
    ctx: AudioContext,
    buffer: AudioBuffer,
    peakGain: number,
    durationSec: number,
    fadeOutSec: number,
    cutoffHz: number
  ): void {
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoffHz;
    filter.Q.value = 0.5;

    const gain = ctx.createGain();
    const fadeStart = Math.max(now + 0.03, now + durationSec - fadeOutSec);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.005, peakGain), now + 0.02);
    gain.gain.setValueAtTime(Math.max(0.005, peakGain), fadeStart);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    src.onended = () => {
      this.activeSwitchSources = this.activeSwitchSources.filter((item) => item !== src);
    };

    this.activeSwitchSources.push(src);
    src.start(now, 0, Math.min(buffer.duration, durationSec + 0.03));
  }

  private playFallbackElementBurst(key: AudioKey, startVol: number, durationMs: number): void {
    const el = new Audio(AUDIO_PATHS[key]);
    el.volume = Math.min(1, startVol);
    const stepMs = 45;
    const steps = Math.max(1, Math.floor(durationMs / stepMs));
    let tick = 0;

    const timerId = window.setInterval(() => {
      tick += 1;
      const ratio = Math.max(0, 1 - tick / steps);
      el.volume = Math.min(1, startVol * ratio);
      if (tick >= steps) {
        window.clearInterval(timerId);
        el.pause();
        this.activeFallbackSwitchEls = this.activeFallbackSwitchEls.filter(
          (item) => item.el !== el
        );
      }
    }, stepMs);

    this.activeFallbackSwitchEls.push({ el, timerId });
    el.onerror = () => {
      window.clearInterval(timerId);
      this.playSynthSfx(key, startVol);
    };
    el.play().catch(() => {
      window.clearInterval(timerId);
      this.playSynthSfx(key, startVol);
    });
  }

  private playBlendedStatic(rawVol: number): void {
    this.stopActiveStaticLayers();

    const ctx = this.ensureContext();
    const glitchBuf = this.decodedBuffers.get('static');
    const noiseBuf = this.decodedBuffers.get('tvNoise');

    if (ctx && ctx.state === 'running' && glitchBuf && noiseBuf) {
      this.playBufferLayer(ctx, glitchBuf, Math.min(1, rawVol * 0.42), 0.45, 0.18, 3600);
      this.playBufferLayer(ctx, noiseBuf, Math.min(1, rawVol * 0.24), 0.36, 0.16, 3400);
      return;
    }

    // Immediate guaranteed-audible blended HTMLAudio fallback while buffers decode
    if (ctx) {
      void this.loadAudioBuffer('static', ctx);
      void this.loadAudioBuffer('tvNoise', ctx);
    }
    this.playFallbackElementBurst('static', rawVol * 0.34, 450);
    this.playFallbackElementBurst('tvNoise', rawVol * 0.18, 380);
  }

  private playSoftTvNoise(rawVol: number): void {
    this.stopActiveStaticLayers();

    const ctx = this.ensureContext();
    const noiseBuf = this.decodedBuffers.get('tvNoise');
    const targetVol = Math.min(1, rawVol * (SFX_GAIN_SCALE.tvNoise ?? 0.34));

    if (ctx && ctx.state === 'running' && noiseBuf) {
      this.playBufferLayer(ctx, noiseBuf, targetVol, 0.42, 0.18, 3400);
      return;
    }

    if (ctx) {
      void this.loadAudioBuffer('tvNoise', ctx);
    }
    this.playFallbackElementBurst('tvNoise', targetVol * 0.85, 420);
  }

  public stopFootsteps(): void {
    for (const timerId of this.activeFootstepTimers) {
      window.clearTimeout(timerId);
    }
    this.activeFootstepTimers = [];

    for (const src of this.activeFootstepSources) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    this.activeFootstepSources = [];

    for (const entry of this.activeFootstepEls) {
      window.clearInterval(entry.timerId);
      try {
        entry.el.pause();
        entry.el.currentTime = 0;
      } catch {
        // ignore
      }
    }
    this.activeFootstepEls = [];
  }

  private playFootstepClip(
    peakVol: number,
    durationSec: number,
    cutoffHz: number,
    pan: number,
    startOffsetSec: number
  ): void {
    const ctx = this.ensureContext();
    const buf = this.decodedBuffers.get('footstep');

    if (ctx && ctx.state === 'running' && buf) {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoffHz;
      filter.Q.value = 0.7;

      const gain = ctx.createGain();
      const safePeak = Math.max(0.004, Math.min(1, peakVol));
      const fadeIn = Math.min(0.18, durationSec * 0.22);
      const fadeOutStart = Math.max(now + fadeIn, now + durationSec * 0.52);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(safePeak, now + fadeIn);
      gain.gain.setValueAtTime(safePeak, fadeOutStart);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

      src.connect(filter);
      if (typeof ctx.createStereoPanner === 'function' && pan !== 0) {
        const panner = ctx.createStereoPanner();
        panner.pan.value = Math.max(-1, Math.min(1, pan));
        filter.connect(panner);
        panner.connect(gain);
      } else {
        filter.connect(gain);
      }
      gain.connect(ctx.destination);

      src.onended = () => {
        this.activeFootstepSources = this.activeFootstepSources.filter(
          (item) => item !== src
        );
      };
      this.activeFootstepSources.push(src);

      const safeOffset =
        buf.duration > durationSec + 0.2
          ? startOffsetSec % Math.max(0.5, buf.duration - durationSec - 0.1)
          : 0;
      src.start(now, safeOffset, Math.min(buf.duration - safeOffset, durationSec + 0.04));
      return;
    }

    if (ctx) {
      void this.loadAudioBuffer('footstep', ctx);
    }

    // HTMLAudio fallback capped to the same short duration with smooth fade-out
    const el = new Audio(AUDIO_PATHS.footstep);
    const startVol = Math.min(1, peakVol);
    el.volume = startVol;
    const durationMs = Math.round(durationSec * 1000);
    const stepMs = 50;
    const steps = Math.max(1, Math.floor(durationMs / stepMs));
    let tick = 0;

    const timerId = window.setInterval(() => {
      tick += 1;
      const ratio = Math.max(0, 1 - tick / steps);
      el.volume = Math.min(1, startVol * ratio);
      if (tick >= steps) {
        window.clearInterval(timerId);
        el.pause();
        this.activeFootstepEls = this.activeFootstepEls.filter((e) => e.el !== el);
      }
    }, stepMs);

    this.activeFootstepEls.push({ el, timerId });
    el.onerror = () => {
      window.clearInterval(timerId);
      this.playSynthSfx('footstep', peakVol);
    };
    el.play().catch(() => {
      window.clearInterval(timerId);
      this.playSynthSfx('footstep', peakVol);
    });
  }

  /**
   * Brief, faint, muffled footsteps panned slightly left/right to feel like
   * someone is quietly walking behind the player in the dark corridor.
   */
  public playPhantomFootstep(): void {
    const rawVol = this.volumes.master * this.volumes.sfx;
    if (rawVol <= 0.005 || typeof window === 'undefined') return;

    this.phantomPanSide = -this.phantomPanSide;
    const pan = this.phantomPanSide * (0.48 + Math.random() * 0.28);
    const randomOffset = 1.2 + Math.random() * 10;
    this.playFootstepClip(rawVol * 0.24, 1.35, 920, pan, randomOffset);
  }

  private playFieldFootstep(rawVol: number): void {
    this.stopFootsteps();

    // Brief, soft player step (never plays the full 21s clip)
    const offset = Math.random() * 6;
    this.playFootstepClip(rawVol * 0.34, 0.85, 1950, 0, offset);

    // Eerie delayed faint echo behind the player (~70% chance)
    if (Math.random() < 0.7) {
      const delayMs = 550 + Math.floor(Math.random() * 320);
      const timerId = window.setTimeout(() => {
        this.activeFootstepTimers = this.activeFootstepTimers.filter(
          (id) => id !== timerId
        );
        this.playPhantomFootstep();
      }, delayMs);
      this.activeFootstepTimers.push(timerId);
    }
  }

  public playSfx(key: AudioKey): void {
    const rawVol = this.volumes.master * this.volumes.sfx;
    if (rawVol <= 0.005 || typeof window === 'undefined') return;

    if (key === 'static') {
      this.playBlendedStatic(rawVol);
      return;
    }
    if (key === 'tvNoise') {
      this.playSoftTvNoise(rawVol);
      return;
    }
    if (key === 'footstep') {
      this.playFieldFootstep(rawVol);
      return;
    }

    const scale = SFX_GAIN_SCALE[key] ?? 0.85;
    const ctx = this.ensureContext();
    const cachedBuf = this.decodedBuffers.get(key);
    if (ctx && ctx.state === 'running' && cachedBuf) {
      const src = ctx.createBufferSource();
      src.buffer = cachedBuf;
      const gain = ctx.createGain();
      gain.gain.value = Math.min(1, rawVol * scale);
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(ctx.currentTime);
      return;
    }

    if (ctx) {
      void this.loadAudioBuffer(key, ctx);
    }

    const audio = new Audio(AUDIO_PATHS[key]);
    audio.volume = Math.min(1, rawVol * scale);
    audio.onerror = () => {
      this.playSynthSfx(key, rawVol);
    };
    audio.play().catch(() => {
      this.playSynthSfx(key, rawVol);
    });
  }

  private playSynthSfx(key: AudioKey, vol: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      if (key === 'static') {
        this.playNoiseBurst(ctx, 0.22, vol * 0.14, 2200);
      } else if (key === 'footstep') {
        this.playTone(ctx, 95, 42, 0.13, 'triangle', vol * 0.32);
      } else if (key === 'breaker') {
        this.playTone(ctx, 220, 70, 0.09, 'square', vol * 0.3);
        this.playNoiseBurst(ctx, 0.05, vol * 0.14, 1800);
      } else if (key === 'cameraTune') {
        this.playTone(ctx, 640, 880, 0.12, 'sine', vol * 0.2);
      } else if (key === 'coffee') {
        this.playTone(ctx, 340, 520, 0.18, 'sine', vol * 0.2);
      } else if (key === 'alert') {
        this.playTone(ctx, 520, 460, 0.22, 'sawtooth', vol * 0.2);
      } else if (key === 'heartbeat' || key === 'heartbeatFast') {
        this.playHeartbeatThump();
      } else if (key === 'jumpscare' || key === 'jump01') {
        this.playTone(ctx, 180, 740, 0.75, 'sawtooth', Math.min(0.6, vol * 0.55));
        this.playNoiseBurst(ctx, 0.7, Math.min(0.4, vol * 0.4), 2400);
      } else if (key === 'tvNoise' || key === 'tvGlitch') {
        this.playNoiseBurst(ctx, 0.28, vol * 0.15, 2200);
      } else if (key === 'knock') {
        this.playTone(ctx, 140, 65, 0.12, 'triangle', vol * 0.42);
      } else if (key === 'cat') {
        this.playTone(ctx, 720, 480, 0.28, 'sawtooth', vol * 0.32);
      } else if (key === 'kontoodluk') {
        this.playTone(ctx, 210, 120, 0.45, 'sawtooth', vol * 0.38);
      } else if (key === 'wangweng') {
        this.playTone(ctx, 310, 260, 0.5, 'sine', vol * 0.3);
      } else if (key === 'paper') {
        this.playNoiseBurst(ctx, 0.14, vol * 0.12, 2400);
      }
    } catch {
      // ignore synth error
    }
  }

  private playTone(
    ctx: AudioContext,
    startHz: number,
    endHz: number,
    durationSec: number,
    type: OscillatorType,
    vol: number
  ): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endHz), now + durationSec);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private playNoiseBurst(
    ctx: AudioContext,
    durationSec: number,
    vol: number,
    cutoffHz: number
  ): void {
    const now = ctx.currentTime;
    const sampleCount = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = Math.min(cutoffHz, 2600);
    filter.Q.value = 0.5;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.003, vol), now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }
}

export const soundManager = new SoundManager();
