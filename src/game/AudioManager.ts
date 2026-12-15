/**
 * Procedural Web Audio API sound & music engine.
 * Unlocks cleanly on first user tap (iOS Safari safe) and provides
 * layered BGM arrangements + expressive cartoon SFX.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  public bgmEnabled = true;
  public sfxEnabled = true;
  private unlocked = false;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private mode: 'normal' | 'typhoon' | 'winter' | 'paused' = 'paused';

  public unlock(): void {
    if (!this.ctx) {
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
    if (!this.unlocked && this.ctx) {
      const buf = this.ctx.createBuffer(1, 1, 22050);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.ctx.destination);
      src.start(0);
      this.unlocked = true;
    }
  }

  public setMode(mode: 'normal' | 'typhoon' | 'winter' | 'paused'): void {
    if (this.mode === mode) return;
    this.mode = mode;
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (mode === 'paused') return;

    const intervalMs = mode === 'typhoon' ? 125 : mode === 'winter' ? 580 : 230;
    this.bgmTimer = window.setInterval(() => {
      if (!this.bgmEnabled || !this.ctx || this.ctx.state !== 'running') return;
      this.playBgmStep();
    }, intervalMs);
  }

  private playBgmStep(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const step = this.bgmStep;

    if (this.mode === 'normal') {
      // Bouncy Japanese zoo marimba melody + warm bassline
      const melody = [392.0, 440.0, 523.25, 440.0, 392.0, 329.63, 293.66, 329.63, 392.0, 523.25, 587.33, 523.25, 440.0, 392.0, 329.63, 293.66];
      const bass = [130.81, 0, 196.0, 0, 146.83, 0, 196.0, 0];
      const mf = melody[step % melody.length];
      this.playTone(mf, 'triangle', 0.16, 0.045, now);
      const bf = bass[step % bass.length];
      if (bf > 0) this.playTone(bf, 'sine', 0.22, 0.055, now);
    } else if (this.mode === 'typhoon') {
      // Hype shonen rock guitar riff + driving bass + snare pulse
      const riff = [220, 220, 261.63, 293.66, 329.63, 293.66, 392.0, 440.0, 392.0, 329.63, 293.66, 261.63, 220, 261.63, 293.66, 392.0];
      const freq = riff[step % riff.length];
      this.playFilteredTone(freq, 'sawtooth', 1600, 0.11, 0.055, now);
      if (step % 2 === 0) this.playTone(110, 'triangle', 0.1, 0.075, now);
      if (step % 4 === 2) this.playNoiseBurst(0.05, 0.04, 1800, now);
    } else if (this.mode === 'winter') {
      // Emotional gentle piano chords & sparse melody
      const notes = [329.63, 293.66, 261.63, 246.94, 220.0, 261.63, 293.66, 196.0, 261.63, 329.63, 293.66, 246.94, 220.0, 196.0, 174.61, 196.0];
      const freq = notes[step % notes.length];
      this.playTone(freq, 'sine', 0.72, 0.065, now);
      if (step % 4 === 0) {
        this.playTone(freq * 0.5, 'sine', 0.95, 0.045, now);
      }
    }
    this.bgmStep++;
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
    startTime: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  private playFilteredTone(
    freq: number,
    type: OscillatorType,
    cutoff: number,
    duration: number,
    volume: number,
    startTime: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, startTime);
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  private playNoiseBurst(duration: number, volume: number, freq: number, startTime: number): void {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, startTime);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(startTime);
  }

  public playWhip(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.12);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);

    this.playMonkeyEffort(now);
  }

  public playMonkeyEffort(startTime?: number): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = startTime ?? this.ctx.currentTime;
    const pitchJitter = 0.92 + Math.random() * 0.18;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(430 * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(790 * pitchJitter, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(510 * pitchJitter, now + 0.14);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1180, now);
    filter.Q.setValueAtTime(3.2, now);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playJump(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(610, now + 0.12);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playCollect(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone(659.25, 'sine', 0.09, 0.1, now);
    this.playTone(987.77, 'sine', 0.16, 0.11, now + 0.06);
  }

  public playSnag(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone(170, 'triangle', 0.1, 0.12, now);
  }

  public playLevelClear(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [392.0, 493.88, 587.33, 783.99, 1046.5].forEach((f, i) => {
      this.playTone(f, 'triangle', 0.24, 0.11, now + i * 0.075);
    });
  }

  public playPageTurn(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone(640, 'sine', 0.07, 0.06, now);
  }

  public playPoofHit(combo = 1): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const mult = Math.min(1.5, 1 + (combo - 1) * 0.08);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(480 * mult, now);
    osc.frequency.exponentialRampToValueAtTime(120 * mult, now + 0.16);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);

    // Soft plushie thump
    this.playNoiseBurst(0.07, 0.08, 420, now);
  }

  public playHugPulse(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone(523.25, 'sine', 0.14, 0.07, now);
  }

  public playTyphoonStart(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [261.63, 329.63, 392.0, 523.25, 659.25].forEach((f, idx) => {
      this.playTone(f, 'sawtooth', 0.18, 0.1, now + idx * 0.045);
    });
    // Crowd cheer shimmer
    this.playNoiseBurst(0.45, 0.09, 1400, now + 0.08);
  }
}
