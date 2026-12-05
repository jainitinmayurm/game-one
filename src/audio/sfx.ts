import type { MaterialForm } from '../game/types';

class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private musicEnabled = true;
  private musicTimer: number | null = null;
  private noteIndex = 0;
  private unlocked = false;

  constructor() {
    if (typeof window !== 'undefined') {
      const unlock = () => {
        this.unlock();
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }
  }

  unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    this.unlocked = true;
  }

  setFlags(sfx: boolean, music: boolean): void {
    this.sfxEnabled = sfx;
    this.musicEnabled = music;
    if (!music) {
      this.stopAmbientLoop();
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended' && this.unlocked) {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.12,
    delay = 0
  ): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  bounce(form: MaterialForm = 'rubber', isBig = false): void {
    if (form === 'stone') {
      this.playTone(135, 85, 0.1, 'triangle', 0.14);
    } else if (form === 'air') {
      this.playTone(280, 540, 0.12, 'sine', 0.11);
    } else {
      this.playTone(isBig ? 150 : 220, isBig ? 310 : 450, 0.11, 'triangle', 0.12);
    }
  }

  spring(): void {
    this.playTone(220, 680, 0.18, 'triangle', 0.13, 0);
    this.playTone(340, 880, 0.16, 'sine', 0.09, 0.05);
  }

  land(intensity = 1, form: MaterialForm = 'rubber'): void {
    const vol = Math.min(0.11, 0.03 + intensity * 0.05);
    if (form === 'stone') {
      this.playTone(95, 48, 0.09, 'triangle', vol * 1.3);
    } else {
      this.playTone(135, 72, 0.07, 'sine', vol);
    }
  }

  ring(combo = 1): void {
    const step = Math.min(8, Math.max(0, combo - 1));
    const mult = Math.pow(1.06, step);
    this.playTone(620 * mult, 860 * mult, 0.09, 'sine', 0.12, 0);
    this.playTone(930 * mult, 1280 * mult, 0.14, 'triangle', 0.11, 0.055);
  }

  checkpoint(): void {
    this.playTone(523.25, 523.25, 0.09, 'triangle', 0.1, 0);
    this.playTone(659.25, 659.25, 0.09, 'triangle', 0.1, 0.08);
    this.playTone(783.99, 783.99, 0.16, 'triangle', 0.12, 0.16);
  }

  morph(form: MaterialForm): void {
    if (form === 'stone') {
      this.playTone(340, 120, 0.18, 'sawtooth', 0.09, 0);
      this.playTone(180, 90, 0.18, 'triangle', 0.11, 0.06);
    } else if (form === 'air') {
      this.playTone(320, 740, 0.16, 'sine', 0.1, 0);
      this.playTone(520, 980, 0.16, 'triangle', 0.09, 0.07);
    } else {
      this.playTone(260, 520, 0.14, 'triangle', 0.1, 0);
    }
  }

  crumble(): void {
    this.playTone(180, 70, 0.12, 'square', 0.08, 0);
    this.playTone(130, 50, 0.12, 'sawtooth', 0.07, 0.04);
  }

  smash(): void {
    this.playTone(150, 45, 0.18, 'sawtooth', 0.14, 0);
    this.playTone(220, 75, 0.12, 'square', 0.09, 0.02);
  }

  switchClick(active: boolean): void {
    this.playTone(active ? 540 : 380, active ? 760 : 280, 0.07, 'square', 0.08);
  }

  speedPad(): void {
    this.playTone(300, 900, 0.15, 'sawtooth', 0.07);
  }

  inflate(): void {
    this.playTone(180, 520, 0.2, 'sawtooth', 0.08);
  }

  deflate(): void {
    this.playTone(520, 160, 0.18, 'sawtooth', 0.08);
  }

  pop(): void {
    this.playTone(280, 52, 0.25, 'sawtooth', 0.15);
    this.playTone(140, 40, 0.26, 'square', 0.09, 0.03);
  }

  portalOpen(): void {
    this.playTone(440, 880, 0.15, 'sine', 0.11, 0);
    this.playTone(554, 1108, 0.19, 'triangle', 0.11, 0.09);
  }

  stageClear(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.18, 'triangle', 0.13, idx * 0.09);
    });
  }

  godModeChime(): void {
    this.playTone(440, 440, 0.08, 'triangle', 0.1, 0);
    this.playTone(659.25, 659.25, 0.08, 'triangle', 0.1, 0.07);
    this.playTone(880, 1318.5, 0.22, 'sine', 0.12, 0.14);
  }

  click(): void {
    this.playTone(420, 320, 0.045, 'triangle', 0.06);
  }

  startAmbientLoop(): void {
    if (!this.musicEnabled || this.musicTimer !== null) return;
    const melody = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 293.66, 392.0];
    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      const freq = melody[this.noteIndex % melody.length];
      this.noteIndex += 1;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.022, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    }, 420);
  }

  stopAmbientLoop(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const audio = new AudioEngine();
