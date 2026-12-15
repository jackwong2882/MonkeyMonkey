/**
 * Multi-harmonic Web Audio API sound & music engine.
 * Adds warm marimba harmonic layering, spring boing, damage thud,
 * wind/snow ambient bed in Winter, and expressive macaque effort SFX.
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

    const intervalMs = mode === 'typhoon' ? 125 : mode === 'winter' ? 600 : 230;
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
      // Warm acoustic marimba chord + light percussive shaker
      const melody = [392.0, 440.0, 523.25, 440.0, 392.0, 329.63, 293.66, 329.63, 392.0, 523.25, 587.33, 523.25, 440.0, 392.0, 329.63, 293.66];
      const bass = [130.81, 0, 196.0, 0, 146.83, 0, 196.0, 0];
      const mf = melody[step % melody.length];
      this.playWarmKey(mf, 0.2, 0.04, now);
      const bf = bass[step % bass.length];
      if (bf > 0) this.playTone(bf, 'sine', 0.24, 0.055, now);
      if (step % 2 === 1) this.playNoiseBurst(0.025, 0.015, 5000, now);
    } else if (this.mode === 'typhoon') {
      const riff = [220, 220, 261.63, 293.66, 329.63, 293.66, 392.0, 440.0, 392.0, 329.63, 293.66, 261.63, 220, 261.63, 293.66, 392.0];
      const freq = riff[step % riff.length];
      this.playFilteredTone(freq, 'sawtooth', 1650, 0.12, 0.052, now);
      if (step % 2 === 0) this.playTone(110, 'triangle', 0.1, 0.075, now);
      if (step % 4 === 2) this.playNoiseBurst(0.055, 0.045, 1900, now);
    } else if (this.mode === 'winter') {
      // Resonant emotional piano chords + soft winter wind sweep
      const notes = [329.63, 293.66, 261.63, 246.94, 220.0, 261.63, 293.66, 196.0];
      const freq = notes[step % notes.length];
      this.playWarmKey(freq, 0.85, 0.055, now);
      if (step % 2 === 0) this.playWarmKey(freq * 0.5, 1.0, 0.038, now);
      if (step % 4 === 0) this.playNoiseBurst(0.55, 0.018, 650, now);
    }
    this.bgmStep++;
  }

  private playWarmKey(freq: number, duration: number, volume: number, startTime: number): void {
    if (!this.ctx) return;
    // Fundamental + soft octave overtone for natural marimba/piano warmth
    this.playTone(freq, 'sine', duration, volume, startTime);
    this.playTone(freq * 2, 'triangle', duration * 0.45, volume * 0.25, startTime);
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
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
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
    gain.gain.setValueAtTime(0.12, now);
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

    gain.gain.setValueAtTime(0.15, now);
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
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.11);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playSpring(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.18);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playHurt(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone(220, 'sawtooth', 0.14, 0.12, now);
    this.playTone(150, 'sawtooth', 0.2, 0.12, now + 0.07);
  }

  public playHeal(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playWarmKey(523.25, 0.14, 0.11, now);
    this.playWarmKey(659.25, 0.18, 0.11, now + 0.08);
  }

  public playCollect(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playWarmKey(659.25, 0.1, 0.09, now);
    this.playWarmKey(987.77, 0.16, 0.1, now + 0.06);
  }

  public playSnag(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone(170, 'triangle', 0.1, 0.11, now);
  }

  public playLevelClear(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [392.0, 493.88, 587.33, 783.99, 1046.5].forEach((f, i) => {
      this.playWarmKey(f, 0.26, 0.1, now + i * 0.075);
    });
  }

  public playPageTurn(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playWarmKey(640, 0.08, 0.06, now);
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
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);

    this.playNoiseBurst(0.07, 0.08, 420, now);
  }

  public playHugPulse(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playWarmKey(523.25, 0.16, 0.06, now);
  }

  public playTyphoonStart(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [261.63, 329.63, 392.0, 523.25, 659.25].forEach((f, idx) => {
      this.playFilteredTone(f, 'sawtooth', 2200, 0.18, 0.09, now + idx * 0.045);
    });
    this.playNoiseBurst(0.45, 0.09, 1400, now + 0.08);
  }
}
