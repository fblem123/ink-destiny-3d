import { gameStore } from '../core/gameStore';

class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (!gameStore.getState().audioEnabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(freq: number, duration: number, startDelay = 0, volume = 0.08, type: OscillatorType = 'sine'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + startDelay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  public playClick(): void {
    this.playTone(523.25, 0.14, 0, 0.04, 'triangle'); // C5
  }

  public playClueFound(): void {
    // Chinese pentatonic pluck: D5 -> G5 -> A5
    this.playTone(587.33, 0.28, 0, 0.06, 'triangle');
    this.playTone(783.99, 0.36, 0.08, 0.055, 'sine');
    this.playTone(880.0, 0.45, 0.16, 0.05, 'sine');
  }

  public playRewrite(): void {
    // Resonant brush-stroke chord: C4 -> G4 -> D5 -> E5
    this.playTone(261.63, 0.65, 0, 0.07, 'triangle');
    this.playTone(392.0, 0.65, 0.06, 0.065, 'sine');
    this.playTone(587.33, 0.72, 0.14, 0.06, 'sine');
    this.playTone(659.25, 0.85, 0.22, 0.055, 'sine');
  }

  public playMindUnlock(): void {
    // Ethereal crystalline ascending arpeggio
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.8, idx * 0.09, 0.06, 'sine');
    });
  }

  public playEnding(): void {
    const notes = [392.0, 440.0, 523.25, 659.25, 783.99];
    notes.forEach((n, idx) => {
      this.playTone(n, 1.1, idx * 0.12, 0.065, 'triangle');
    });
  }
}

export const audioEngine = new ProceduralAudioEngine();
