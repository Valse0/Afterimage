import type { RegionId } from '../core/types.ts';
import { REGIONS } from '../data/regions.ts';

const MUTE_KEY = 'afterimage.muted';

const SCALES: Record<'dorian' | 'minor' | 'lydian', number[]> = {
  dorian: [0, 2, 3, 5, 7, 9, 10, 12, 14, 15, 19],
  minor: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 19],
  lydian: [0, 2, 4, 6, 7, 9, 11, 12, 14, 16, 19],
};

function semitone(root: number, s: number): number {
  return root * Math.pow(2, s / 12);
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private padOscs: OscillatorNode[] = [];
  private chimeTimer: number | null = null;
  private currentRegion: RegionId = 'delay_temple';
  private muted: boolean = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      // Ignore
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.7, this.ctx.currentTime, 0.12);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) this.unlock();
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.7;
      this.masterGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.08;
      this.ambientGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.startAmbient(this.currentRegion);
  }

  public setRegion(region: RegionId): void {
    if (this.currentRegion === region && this.padOscs.length > 0) return;
    this.currentRegion = region;
    if (this.ctx && this.ctx.state === 'running') {
      this.startAmbient(region);
    }
  }

  private stopAmbient(): void {
    for (const o of this.padOscs) {
      try {
        o.stop();
        o.disconnect();
      } catch {
        // Ignore
      }
    }
    this.padOscs = [];
    if (this.chimeTimer !== null) {
      window.clearInterval(this.chimeTimer);
      this.chimeTimer = null;
    }
  }

  private startAmbient(region: RegionId): void {
    if (!this.ctx || !this.ambientGain) return;
    this.stopAmbient();

    const pal = REGIONS[region];
    const now = this.ctx.currentTime;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    filter.connect(this.ambientGain);

    // Warm subtle drone chord (root + fifth + soft octave)
    const freqs = [pal.musicRoot * 0.5, pal.musicRoot * 0.75, pal.musicRoot];
    for (const [i, f] of freqs.entries()) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.35 : 0.14, now + 1.4);
      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      this.padOscs.push(osc);
    }

    // Occasional distant celesta/harp note
    const scale = SCALES[pal.musicMode];
    this.chimeTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      if (Math.random() > 0.65) return;
      const deg = scale[Math.floor(Math.random() * scale.length)];
      this.playTone(semitone(pal.musicRoot * 2, deg), 0.028, 2.2, 'sine');
    }, 3200);
  }

  private playTone(
    freq: number,
    volume: number,
    duration: number,
    type: OscillatorType = 'sine',
    delay = 0
  ): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + duration + 0.04);
  }

  public playStep(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const pal = REGIONS[this.currentRegion];
    const jitter = 0.94 + Math.random() * 0.12;
    this.playTone(pal.musicRoot * 0.8 * jitter, 0.06, 0.11, 'triangle');
    this.playTone(pal.musicRoot * 1.5 * jitter, 0.022, 0.07, 'sine');
  }

  public playWait(): void {
    const pal = REGIONS[this.currentRegion];
    this.playTone(pal.musicRoot * 2, 0.045, 0.55, 'sine');
    this.playTone(pal.musicRoot * 3, 0.02, 0.65, 'sine', 0.07);
  }

  public playSelect(): void {
    const pal = REGIONS[this.currentRegion];
    this.playTone(pal.musicRoot * 2.5, 0.06, 0.24, 'triangle');
    this.playTone(pal.musicRoot * 3.75, 0.035, 0.36, 'sine', 0.04);
  }

  public playSwap(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const pal = REGIONS[this.currentRegion];
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pal.musicRoot * 1.1, now);
    osc.frequency.exponentialRampToValueAtTime(pal.musicRoot * 2.6, now + 0.22);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.45);

    this.playTone(pal.musicRoot * 3, 0.05, 0.55, 'triangle', 0.08);
    this.playTone(pal.musicRoot * 4, 0.03, 0.65, 'sine', 0.14);
  }

  public playPlateActivate(kind: 'amber' | 'cyan' | 'violet'): void {
    const pal = REGIONS[this.currentRegion];
    const mult = kind === 'cyan' ? 2.5 : kind === 'violet' ? 1.88 : 2.0;
    this.playTone(pal.musicRoot * mult, 0.065, 0.5, 'sine');
    this.playTone(pal.musicRoot * mult * 1.5, 0.04, 0.7, 'triangle', 0.06);
  }

  public playEchoWarp(): void {
    const pal = REGIONS[this.currentRegion];
    this.playTone(pal.musicRoot * 3.2, 0.04, 0.3, 'sine');
    this.playTone(pal.musicRoot * 4.2, 0.03, 0.4, 'sine', 0.05);
  }

  public playUndo(): void {
    const pal = REGIONS[this.currentRegion];
    this.playTone(pal.musicRoot * 1.5, 0.05, 0.18, 'triangle');
    this.playTone(pal.musicRoot * 1.15, 0.04, 0.22, 'sine', 0.05);
  }

  public playBlocked(): void {
    this.playTone(130, 0.06, 0.14, 'sawtooth');
  }

  public playWin(): void {
    const pal = REGIONS[this.currentRegion];
    const scale = SCALES[pal.musicMode];
    const notes = [0, 2, 4, 6, 7, 9];
    notes.forEach((idx, i) => {
      const deg = scale[Math.min(idx, scale.length - 1)];
      this.playTone(semitone(pal.musicRoot * 1.5, deg), 0.085, 1.5, 'triangle', i * 0.1);
      this.playTone(semitone(pal.musicRoot * 3, deg), 0.03, 1.4, 'sine', i * 0.1 + 0.02);
    });
  }

  public playHint(): void {
    const pal = REGIONS[this.currentRegion];
    this.playTone(pal.musicRoot * 2.25, 0.055, 0.45, 'sine');
    this.playTone(pal.musicRoot * 3.0, 0.045, 0.55, 'sine', 0.09);
  }
}

export const sound = new SoundEngine();
