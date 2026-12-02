import type { Sfx } from '../logic/interaction';

type Tone = { freq: number; start: number; dur: number; type?: OscillatorType; gain?: number };

const SFX_TONES: Record<Sfx, Tone[]> = {
  pickup: [{ freq: 520, start: 0, dur: 0.07, type: 'triangle' }],
  place: [{ freq: 330, start: 0, dur: 0.08, type: 'triangle' }],
  order: [
    { freq: 660, start: 0, dur: 0.08 },
    { freq: 880, start: 0.08, dur: 0.12 },
  ],
  bell: [
    { freq: 1318, start: 0, dur: 0.35, type: 'sine', gain: 0.18 },
    { freq: 1760, start: 0.09, dur: 0.5, type: 'sine', gain: 0.14 },
    { freq: 2093, start: 0.18, dur: 0.6, type: 'sine', gain: 0.1 },
  ],
  error: [
    { freq: 160, start: 0, dur: 0.18, type: 'sawtooth', gain: 0.12 },
    { freq: 120, start: 0.12, dur: 0.22, type: 'sawtooth', gain: 0.12 },
  ],
  trash: [{ freq: 200, start: 0, dur: 0.14, type: 'square', gain: 0.07 }],
  chop: [
    { freq: 700, start: 0, dur: 0.03, type: 'square', gain: 0.08 },
    { freq: 650, start: 0.09, dur: 0.03, type: 'square', gain: 0.08 },
    { freq: 600, start: 0.18, dur: 0.03, type: 'square', gain: 0.08 },
  ],
  sizzle: [{ freq: 90, start: 0, dur: 0.2, type: 'sawtooth', gain: 0.05 }],
};

/** C major pentatonic, two octaves: a calm looping tune with no audio files. */
const MELODY = [261.6, 329.6, 392, 440, 523.3, 440, 392, 329.6];
const BASS = [130.8, 130.8, 98, 98, 110, 110, 98, 98];

/** Procedural audio via Web Audio. Created lazily after a user gesture. */
export class SoundSystem {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private sizzleGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private step = 0;
  muted = false;

  /** Call from a click/keypress handler. */
  unlock(): void {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.6;
      this.master.connect(this.ctx.destination);
      this.noise = this.makeNoise();
      this.startSizzle();
    }
    void this.ctx.resume();
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.6;
    return this.muted;
  }

  play(name: Sfx): void {
    for (const tone of SFX_TONES[name]) this.tone(tone);
  }

  footstep(): void {
    this.burst(0.04, 0.05, 500);
  }

  /** 0..1: how many things are cooking right now. */
  setSizzle(level: number): void {
    if (!this.sizzleGain || !this.ctx) return;
    this.sizzleGain.gain.setTargetAtTime(Math.min(1, level) * 0.06, this.ctx.currentTime, 0.2);
  }

  startMusic(): void {
    if (this.musicTimer !== null || !this.ctx) return;
    this.musicTimer = window.setInterval(() => this.tickMusic(), 320);
  }

  stopMusic(): void {
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  private tickMusic(): void {
    this.tone({
      freq: MELODY[this.step % MELODY.length],
      start: 0,
      dur: 0.28,
      type: 'triangle',
      gain: 0.035,
    });
    if (this.step % 2 === 0) {
      this.tone({
        freq: BASS[this.step % BASS.length],
        start: 0,
        dur: 0.5,
        type: 'sine',
        gain: 0.05,
      });
    }
    this.step++;
  }

  private tone({ freq, start, dur, type = 'sine', gain = 0.1 }: Tone): void {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + start;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private burst(dur: number, gain: number, cutoff: number): void {
    if (!this.ctx || !this.master || !this.noise) return;
    const t0 = this.ctx.currentTime;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    source.connect(filter).connect(amp).connect(this.master);
    source.start(t0, Math.random());
    source.stop(t0 + dur + 0.02);
  }

  private makeNoise(): AudioBuffer {
    const ctx = this.ctx!;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  private startSizzle(): void {
    if (!this.ctx || !this.master || !this.noise) return;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 3500;
    this.sizzleGain = this.ctx.createGain();
    this.sizzleGain.gain.value = 0;
    source.connect(filter).connect(this.sizzleGain).connect(this.master);
    source.start();
  }
}
