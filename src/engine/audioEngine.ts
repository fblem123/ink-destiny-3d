import { gameStore } from '../core/gameStore';
import type { IAudioDriver, SfxKind } from '../core/interfaces';
import type { WorldMood } from '../core/types';

/**
 * Lightweight procedural Chinese Pentatonic Web Audio synthesizer.
 * Zero external audio assets; synthesizes soft guzheng plucks, jade chimes,
 * brush sweeps, and a delicate mood-reactive night pavilion ambient chime bed.
 */
class ProceduralPentatonicAudioEngine implements IAudioDriver {
  private ctx: AudioContext | null = null;
  private ambientTimer: number | null = null;
  private currentMood: WorldMood = 'moonlit';
  private ambientStep = 0;

  private ensureContext(): AudioContext | null {
    if (!gameStore.getState().audioEnabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Synthesize a warm plucked string note with gentle low-pass decay */
  private playPluck(
    freq: number,
    duration: number,
    startDelay = 0,
    volume = 0.055,
    waveform: OscillatorType = 'triangle',
    cutoffHz = 2200
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + startDelay;
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    const overGain = ctx.createGain();

    osc.type = waveform;
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, now);
    overGain.gain.setValueAtTime(0.24, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(320, freq * 1.3), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    overtone.connect(overGain);
    overGain.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + duration + 0.04);
    overtone.stop(now + duration + 0.04);
  }

  public startAmbient(): void {
    if (typeof window === 'undefined' || this.ambientTimer !== null) return;
    // Delicate sparse guzheng / wind-chime ambient motifs every ~3.4s
    const scales: Record<WorldMood, number[]> = {
      moonlit: [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25], // D Gong pentatonic
      tense: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0],            // A Yu minor pentatonic
      exposed: [196.0, 220.0, 261.63, 329.63, 392.0],
      triumph: [329.63, 392.0, 440.0, 523.25, 659.25, 783.99],
      eclipse: [146.83, 174.61, 220.0, 261.63, 293.66],
    };

    const tick = () => {
      const state = gameStore.getState();
      if (state.started && state.audioEnabled && !document.hidden) {
        const notes = scales[this.currentMood];
        const idx = (this.ambientStep * 2 + (this.ambientStep % 3)) % notes.length;
        const freq = notes[idx];
        this.playPluck(freq, 2.2, 0, 0.014, 'sine', 1200);
        if (this.ambientStep % 3 === 1) {
          const harm = notes[(idx + 2) % notes.length];
          this.playPluck(harm, 1.9, 0.42, 0.01, 'sine', 1400);
        }
        this.ambientStep++;
      }
      this.ambientTimer = window.setTimeout(tick, 3200 + Math.random() * 1600);
    };

    this.ambientTimer = window.setTimeout(tick, 2200);
  }

  public setAmbientMood(mood: WorldMood): void {
    this.currentMood = mood;
  }

  public syncEnabled(enabled: boolean): void {
    if (!enabled && this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    } else if (enabled && this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public play(kind: SfxKind): void {
    switch (kind) {
      case 'click':
        this.playClick();
        break;
      case 'clueFound':
        this.playClueFound();
        break;
      case 'rewrite':
        this.playRewrite();
        break;
      case 'mindUnlock':
        this.playMindUnlock();
        break;
      case 'ending':
        this.playEnding();
        break;
      case 'contradiction':
        this.playContradiction();
        break;
      case 'snapshot':
        this.playSnapshot();
        break;
      case 'footstep':
        this.playFootstep();
        break;
    }
  }

  public playClick(): void {
    this.playPluck(587.33, 0.14, 0, 0.032, 'triangle', 1800);
  }

  public playFootstep(): void {
    this.playPluck(135 + Math.random() * 25, 0.06, 0, 0.012, 'sine', 420);
  }

  public playClueFound(): void {
    this.playPluck(587.33, 0.34, 0, 0.055, 'triangle', 2600);
    this.playPluck(783.99, 0.42, 0.09, 0.05, 'sine', 2800);
    this.playPluck(880.0, 0.62, 0.18, 0.048, 'sine', 3000);
  }

  public playContradiction(): void {
    // Dramatic taut guzheng pluck on spotting a lie
    this.playPluck(440.0, 0.25, 0, 0.055, 'sawtooth', 1400);
    this.playPluck(659.25, 0.48, 0.07, 0.05, 'triangle', 2200);
  }

  public playSnapshot(): void {
    this.playPluck(523.25, 0.28, 0, 0.042, 'sine', 2200);
    this.playPluck(659.25, 0.38, 0.08, 0.042, 'sine', 2400);
  }

  public playRewrite(): void {
    // Rich resonant calligraphic chord: D4 -> A4 -> D5 -> E5 -> A5
    const notes = [293.66, 440.0, 587.33, 659.25, 880.0];
    notes.forEach((n, idx) => {
      this.playPluck(n, 0.95, idx * 0.07, 0.052, idx < 2 ? 'triangle' : 'sine', 2800);
    });
  }

  public playMindUnlock(): void {
    // Crystalline jade-chime ascending pentatonic arpeggio
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playPluck(n, 1.05, idx * 0.09, 0.052, 'sine', 3600);
    });
  }

  public playEnding(): void {
    const notes = [392.0, 440.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playPluck(n, 1.25, idx * 0.12, 0.055, 'triangle', 2600);
    });
  }
}

export const audioEngine = new ProceduralPentatonicAudioEngine();
