import { AUDIO_PATHS, AudioKey } from '../data/mediaManifest';
import { AudioSettings } from '../types/game';

class SoundManager {
  private ctx: AudioContext | null = null;
  private volumes: AudioSettings = { master: 0.75, sfx: 0.85, ambient: 0.55 };

  private ambientEl: HTMLAudioElement | null = null;
  private ambientOsc: OscillatorNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientRunning = false;

  private heartbeatEl: HTMLAudioElement | null = null;
  private heartbeatSrc: string | null = null;
  private heartbeatTimer: number | null = null;
  private heartbeatLevel: 0 | 1 | 2 | 3 = 0;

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
    this.ensureContext();
  }

  public getVolumes(): AudioSettings {
    return { ...this.volumes };
  }

  public setVolumes(next: Partial<AudioSettings>): void {
    this.volumes = { ...this.volumes, ...next };
    if (this.ambientEl) {
      this.ambientEl.volume = this.volumes.master * this.volumes.ambient;
    }
    if (this.heartbeatEl) {
      this.heartbeatEl.volume = Math.min(1, this.volumes.master * this.volumes.sfx * 0.72);
    }
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(
        this.volumes.master * this.volumes.ambient * 0.055,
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

    // Try real ambient MP3 first; fallback to subtle 58Hz neon hum if missing
    if (!this.ambientEl) {
      const el = new Audio(AUDIO_PATHS.ambient);
      el.loop = true;
      el.volume = this.volumes.master * this.volumes.ambient;
      el.onerror = () => {
        if (this.ambientRunning) {
          this.startSynthAmbient();
        }
      };
      this.ambientEl = el;
    }
    this.ambientEl.volume = this.volumes.master * this.volumes.ambient;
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
      filter.frequency.value = 140;

      gain.gain.value = this.volumes.master * this.volumes.ambient * 0.055;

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
    const vol = this.volumes.master * this.volumes.sfx * 0.38;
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

  public playSfx(key: AudioKey): void {
    const vol = this.volumes.master * this.volumes.sfx;
    if (vol <= 0.005 || typeof window === 'undefined') return;

    const audio = new Audio(AUDIO_PATHS[key]);
    audio.volume = Math.min(1, vol);
    audio.onerror = () => {
      this.playSynthSfx(key, vol);
    };
    audio.play().catch(() => {
      this.playSynthSfx(key, vol);
    });
  }

  private playSynthSfx(key: AudioKey, vol: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      if (key === 'static') {
        this.playNoiseBurst(ctx, 0.14, vol * 0.22, 1600);
      } else if (key === 'footstep') {
        this.playTone(ctx, 95, 42, 0.13, 'triangle', vol * 0.35);
      } else if (key === 'breaker') {
        this.playTone(ctx, 220, 70, 0.09, 'square', vol * 0.35);
        this.playNoiseBurst(ctx, 0.05, vol * 0.2, 2400);
      } else if (key === 'cameraTune') {
        this.playTone(ctx, 640, 880, 0.12, 'sine', vol * 0.22);
      } else if (key === 'coffee') {
        this.playTone(ctx, 340, 520, 0.18, 'sine', vol * 0.2);
      } else if (key === 'alert') {
        this.playTone(ctx, 520, 460, 0.22, 'sawtooth', vol * 0.22);
      } else if (key === 'heartbeat' || key === 'heartbeatFast') {
        this.playHeartbeatThump();
      } else if (key === 'jumpscare' || key === 'jump01') {
        this.playTone(ctx, 180, 780, 0.75, 'sawtooth', Math.min(0.65, vol * 0.6));
        this.playNoiseBurst(ctx, 0.75, Math.min(0.55, vol * 0.5), 3200);
      } else if (key === 'tvNoise') {
        this.playNoiseBurst(ctx, 0.28, vol * 0.25, 1800);
      } else if (key === 'knock') {
        this.playTone(ctx, 140, 65, 0.12, 'triangle', vol * 0.45);
      } else if (key === 'cat') {
        this.playTone(ctx, 720, 480, 0.28, 'sawtooth', vol * 0.35);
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
    const sampleCount = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoffHz;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }
}

export const soundManager = new SoundManager();
