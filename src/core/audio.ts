import type { WingId } from '../types/museum';

/**
 * Pure Web Audio API procedural soundscape & footstep synthesizer.
 * Zero external audio assets required.
 */
export class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private muted = true;
  private volume = 0.55;
  private chordTimer: number | null = null;
  private stepIdx = 0;
  private noiseBuffer: AudioBuffer | null = null;

  // Serene warm felt-piano chord cycle (Cmaj9 -> Am9 -> Fmaj9 -> G6)
  private readonly chordCycle: number[][] = [
    [261.63, 329.63, 392.0, 493.88, 587.33],
    [220.0, 261.63, 329.63, 392.0, 493.88],
    [174.61, 261.63, 329.63, 349.23, 440.0],
    [196.0, 293.66, 329.63, 392.0, 493.88]
  ];

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.34;
      this.ambientGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.48;
      this.sfxGain.connect(this.masterGain);

      // Build reusable short white-noise buffer for footsteps
      const sampleRate = this.ctx.sampleRate;
      const len = Math.floor(sampleRate * 0.14);
      const buffer = this.ctx.createBuffer(1, len, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleRate * 0.025));
      }
      this.noiseBuffer = buffer;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, now, 0.08);

    if (!muted) {
      this.startAmbientLoop();
    } else {
      this.stopAmbientLoop();
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (!this.ctx || !this.masterGain || this.muted) return;
    this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
  }

  private startAmbientLoop(): void {
    if (this.chordTimer !== null) return;
    this.playAmbientChord();
    this.chordTimer = window.setInterval(() => {
      if (!this.muted) {
        this.playAmbientChord();
      }
    }, 4800);
  }

  private stopAmbientLoop(): void {
    if (this.chordTimer !== null) {
      window.clearInterval(this.chordTimer);
      this.chordTimer = null;
    }
  }

  private playAmbientChord(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.ambientGain || this.muted) return;

    const notes = this.chordCycle[this.stepIdx % this.chordCycle.length];
    this.stepIdx += 1;
    const baseTime = ctx.currentTime + 0.04;

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.value = freq;
      sub.type = 'sine';
      sub.frequency.value = freq * 0.5;

      filter.type = 'lowpass';
      filter.frequency.value = 950;
      filter.Q.value = 0.7;

      const noteStart = baseTime + i * 0.14;
      const peak = 0.065 / Math.sqrt(notes.length);

      env.gain.setValueAtTime(0.0001, noteStart);
      env.gain.linearRampToValueAtTime(peak, noteStart + 0.35);
      env.gain.exponentialRampToValueAtTime(0.0001, noteStart + 5.1);

      osc.connect(filter);
      sub.connect(filter);
      filter.connect(env);
      env.connect(this.ambientGain!);

      osc.start(noteStart);
      sub.start(noteStart);
      osc.stop(noteStart + 5.25);
      sub.stop(noteStart + 5.25);
    });
  }

  public playFootstep(wing: WingId): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer) return;

    const now = ctx.currentTime;

    // Soft filtered transient
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';

    // Surface acoustic shaping
    if (wing === 'plaza') {
      bandpass.frequency.value = 1150;
      bandpass.Q.value = 1.6;
    } else if (wing === 'rotunda' || wing === 'friends') {
      bandpass.frequency.value = 1480;
      bandpass.Q.value = 2.6;
    } else {
      // Wood gallery warmth
      bandpass.frequency.value = 540;
      bandpass.Q.value = 1.9;
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    src.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);

    // Subtle low heel thud
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(wing === 'rotunda' ? 115 : 88, now);
    thud.frequency.exponentialRampToValueAtTime(42, now + 0.06);
    thudGain.gain.setValueAtTime(0.055, now);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);

    thud.connect(thudGain);
    thudGain.connect(this.sfxGain);
    thud.start(now);
    thud.stop(now + 0.07);
  }

  public playUnlockChime(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const tones = [523.25, 659.25, 783.99, 1046.5];
    const now = ctx.currentTime;
    tones.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t = now + idx * 0.09;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 1.35);
    });
  }

  public dispose(): void {
    this.stopAmbientLoop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

