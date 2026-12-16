import { AUDIO_PATHS, AudioKey } from '../data/mediaManifest';
import { AudioSettings } from '../types/game';

const AMBIENT_GAIN_FACTOR = 0.32;

const SFX_GAIN_SCALE: Partial<Record<AudioKey, number>> = {
  static: 0.2,
  tvNoise: 0.22,
  alert: 0.55,
  footstep: 0.65,
  jumpscare: 0.75,
  jump01: 0.75,
};

class SoundManager {
  private ctx: AudioContext | null = null;
  private volumes: AudioSettings = { master: 0.75, sfx: 0.85, ambient: 0.38 };

  private ambientEl: HTMLAudioElement | null = null;
  private ambientSourceNode: MediaElementAudioSourceNode | null = null;
  private ambientFilterNode: BiquadFilterNode | null = null;
  private ambientMediaGain: GainNode | null = null;
  private ambientOsc: OscillatorNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientRunning = false;

  private heartbeatEl: HTMLAudioElement | null = null;
  private heartbeatSrc: string | null = null;
  private heartbeatTimer: number | null = null;
  private heartbeatLevel: 0 | 1 | 2 | 3 = 0;

  private decodedBuffers = new Map<AudioKey, AudioBuffer>();
  private pendingDecodes = new Map<AudioKey, Promise<AudioBuffer | null>>();
  private activeStaticSource: AudioBufferSourceNode | null = null;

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
      // Pre-warm static buffer on first gesture for instant soft switching
      void this.loadAudioBuffer('static', ctx);
    }
  }

  public getVolumes(): AudioSettings {
    return { ...this.volumes };
  }

  public setVolumes(next: Partial<AudioSettings>): void {
    this.volumes = { ...this.volumes, ...next };
    const ambientGainValue = this.volumes.master * this.volumes.ambient * AMBIENT_GAIN_FACTOR;

    if (this.ambientMediaGain && this.ctx) {
      this.ambientMediaGain.gain.setTargetAtTime(
        ambientGainValue,
        this.ctx.currentTime,
        0.08
      );
    } else if (this.ambientEl) {
      this.ambientEl.volume = Math.min(1, this.volumes.master * this.volumes.ambient * 0.28);
    }

    if (this.heartbeatEl) {
      this.heartbeatEl.volume = Math.min(1, this.volumes.master * this.volumes.sfx * 0.72);
    }
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(
        this.volumes.master * this.volumes.ambient * 0.04,
        this.ctx.currentTime,
        0.1
      );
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

    const ctx = this.ensureContext();

    // Try real ambient MP3 first through a warm low-pass filter; fallback to soft 58Hz hum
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

    if (ctx && !this.ambientSourceNode) {
      try {
        const src = ctx.createMediaElementSource(this.ambientEl);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1500;
        filter.Q.value = 0.55;

        const gain = ctx.createGain();
        gain.gain.value = this.volumes.master * this.volumes.ambient * AMBIENT_GAIN_FACTOR;

        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        this.ambientSourceNode = src;
        this.ambientFilterNode = filter;
        this.ambientMediaGain = gain;
        this.ambientEl.volume = 1;
      } catch {
        this.ambientEl.volume = Math.min(1, this.volumes.master * this.volumes.ambient * 0.28);
      }
    } else if (this.ambientMediaGain && ctx) {
      this.ambientMediaGain.gain.setTargetAtTime(
        this.volumes.master * this.volumes.ambient * AMBIENT_GAIN_FACTOR,
        ctx.currentTime,
        0.08
      );
    } else {
      this.ambientEl.volume = Math.min(1, this.volumes.master * this.volumes.ambient * 0.28);
    }

    void this.ambientFilterNode;

    this.ambientEl.play().catch(() => {
      if (this.ambientRunning) {
        this.startSynthAmbient();
      }
    });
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
      filter.frequency.value = 130;

      gain.gain.value = this.volumes.master * this.volumes.ambient * 0.04;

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
    this.heartbeatEl.volume = Math.min(1, this.volumes.master * this.volumes.sfx * 0.72);
    this.heartbeatEl.play().catch(startSynthFallback);
  }

  private playHeartbeatThump(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const vol = this.volumes.master * this.volumes.sfx * 0.35;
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

  private playFilteredStaticBurst(key: AudioKey, rawVol: number): void {
    const ctx = this.ensureContext();
    const scaledVol = Math.min(1, rawVol * (SFX_GAIN_SCALE[key] ?? 0.2));
    if (!ctx) {
      this.playSynthSfx(key, rawVol);
      return;
    }

    const burstDuration = key === 'tvNoise' ? 0.36 : 0.26;

    void this.loadAudioBuffer(key, ctx).then((buffer) => {
      if (!buffer) {
        this.playSynthSfx(key, rawVol);
        return;
      }

      if (this.activeStaticSource) {
        try {
          this.activeStaticSource.stop();
        } catch {
          // ignore if already ended
        }
        this.activeStaticSource = null;
      }

      try {
        const now = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = buffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1300;
        filter.Q.value = 0.6;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(scaledVol, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + burstDuration);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        src.onended = () => {
          if (this.activeStaticSource === src) {
            this.activeStaticSource = null;
          }
        };

        this.activeStaticSource = src;
        src.start(now, 0, Math.min(buffer.duration, burstDuration + 0.02));
      } catch {
        this.playSynthSfx(key, rawVol);
      }
    });
  }

  public playSfx(key: AudioKey): void {
    const rawVol = this.volumes.master * this.volumes.sfx;
    if (rawVol <= 0.005 || typeof window === 'undefined') return;

    if (key === 'static' || key === 'tvNoise') {
      this.playFilteredStaticBurst(key, rawVol);
      return;
    }

    const scale = SFX_GAIN_SCALE[key] ?? 0.85;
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
        this.playNoiseBurst(ctx, 0.16, vol * 0.09, 950);
      } else if (key === 'footstep') {
        this.playTone(ctx, 95, 42, 0.13, 'triangle', vol * 0.3);
      } else if (key === 'breaker') {
        this.playTone(ctx, 220, 70, 0.09, 'square', vol * 0.3);
        this.playNoiseBurst(ctx, 0.05, vol * 0.12, 950);
      } else if (key === 'cameraTune') {
        this.playTone(ctx, 640, 880, 0.12, 'sine', vol * 0.2);
      } else if (key === 'coffee') {
        this.playTone(ctx, 340, 520, 0.18, 'sine', vol * 0.2);
      } else if (key === 'alert') {
        this.playTone(ctx, 520, 460, 0.22, 'sawtooth', vol * 0.18);
      } else if (key === 'heartbeat' || key === 'heartbeatFast') {
        this.playHeartbeatThump();
      } else if (key === 'jumpscare' || key === 'jump01') {
        this.playTone(ctx, 180, 720, 0.75, 'sawtooth', Math.min(0.55, vol * 0.5));
        this.playNoiseBurst(ctx, 0.7, Math.min(0.35, vol * 0.35), 950);
      } else if (key === 'tvNoise') {
        this.playNoiseBurst(ctx, 0.24, vol * 0.11, 950);
      } else if (key === 'knock') {
        this.playTone(ctx, 140, 65, 0.12, 'triangle', vol * 0.4);
      } else if (key === 'cat') {
        this.playTone(ctx, 720, 480, 0.28, 'sawtooth', vol * 0.3);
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
    filter.frequency.value = Math.min(cutoffHz, 950);
    filter.Q.value = 0.5;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.002, vol), now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }
}

export const soundManager = new SoundManager();
