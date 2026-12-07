/**
 * All sound is synthesised with WebAudio: no audio files, nothing to license, nothing to download.
 * SFX: ting (correct), bup (wrong), tick (time running out), click, whoosh, chime (new best).
 * Music: a quiet night ambience of crickets and soft pentatonic notes.
 */
export type Sfx = 'ting' | 'bup' | 'tick' | 'click' | 'whoosh' | 'chime' | 'pop';

export class SoundService {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private musicTimer: ReturnType<typeof setTimeout> | null = null;
  private suspendedByPause = false;
  sfxOn = true;
  musicOn = true;

  /** Browsers only allow audio after a user gesture: call on the first tap. */
  unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.7;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.35;
      this.musicGain.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    this.syncMusic();
  }

  setSfx(on: boolean): void {
    this.sfxOn = on;
  }

  setMusic(on: boolean): void {
    this.musicOn = on;
    this.syncMusic();
  }

  /** Facebook onPause / tab hidden. */
  suspend(): void {
    this.suspendedByPause = true;
    this.stopMusic();
    void this.ctx?.suspend();
  }

  resume(): void {
    if (!this.suspendedByPause) return;
    this.suspendedByPause = false;
    void this.ctx?.resume();
    this.syncMusic();
  }

  private tone(freq: number, start: number, dur: number, type: OscillatorType, vol: number, endFreq?: number, dest?: AudioNode): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + Math.min(0.015, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g).connect(dest ?? this.master!);
    o.start(start);
    o.stop(start + dur + 0.02);
  }

  private noiseBurst(start: number, dur: number, vol: number, fromHz: number, toHz: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(fromHz, start);
    f.frequency.exponentialRampToValueAtTime(toHz, start + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(start);
    src.stop(start + dur);
  }

  play(name: Sfx): void {
    if (!this.sfxOn || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.005;
    switch (name) {
      case 'ting':
        this.tone(1318.5, t, 0.35, 'sine', 0.35);
        this.tone(1975.5, t + 0.08, 0.45, 'sine', 0.25);
        break;
      case 'chime':
        [1046.5, 1318.5, 1568, 2093].forEach((f, i) => this.tone(f, t + i * 0.09, 0.5, 'sine', 0.22));
        break;
      case 'bup':
        this.tone(260, t, 0.22, 'sine', 0.5, 70);
        this.noiseBurst(t, 0.06, 0.15, 600, 200);
        break;
      case 'tick':
        this.tone(1900, t, 0.04, 'square', 0.08);
        break;
      case 'click':
        this.tone(720, t, 0.05, 'triangle', 0.18, 520);
        break;
      case 'pop':
        this.tone(520, t, 0.08, 'sine', 0.2, 900);
        break;
      case 'whoosh':
        this.noiseBurst(t, 0.35, 0.12, 300, 2400);
        break;
    }
  }

  private syncMusic(): void {
    const shouldPlay = this.musicOn && !!this.ctx && this.ctx.state !== 'closed' && !this.suspendedByPause;
    if (shouldPlay && !this.musicTimer) this.scheduleMusic();
    if (!shouldPlay) this.stopMusic();
  }

  private stopMusic(): void {
    if (this.musicTimer) clearTimeout(this.musicTimer);
    this.musicTimer = null;
  }

  /** Crickets (fast amplitude-modulated chirps) and an occasional soft pentatonic note. */
  private scheduleMusic(): void {
    const loop = () => {
      if (!this.ctx || !this.musicOn) return;
      if (this.ctx.state === 'running') {
        const t = this.ctx.currentTime + 0.02;
        const chirps = 2 + Math.floor(Math.random() * 3);
        const pitch = 4200 + Math.random() * 600;
        for (let i = 0; i < chirps; i++) this.tone(pitch, t + i * 0.07, 0.045, 'sine', 0.05, undefined, this.musicGain!);
        if (Math.random() < 0.45) {
          const scale = [392, 440, 523.25, 587.33, 659.25, 784];
          const f = scale[Math.floor(Math.random() * scale.length)];
          this.tone(f, t + 0.1, 2.2, 'sine', 0.07, undefined, this.musicGain!);
        }
      }
      this.musicTimer = setTimeout(loop, 700 + Math.random() * 900);
    };
    this.musicTimer = setTimeout(loop, 200);
  }
}
