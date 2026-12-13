/**
 * Procedural Web Audio API sound & music engine.
 * Unlocks cleanly on first user tap (iOS Safari safe) and provides
 * immediate cartoon SFX + hype typhoon synth + winter piano fallback.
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
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.unlocked && this.ctx) {
      // Play silent buffer to unlock iOS Safari audio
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

    const intervalMs = mode === 'typhoon' ? 140 : mode === 'winter' ? 680 : 280;
    this.bgmTimer = window.setInterval(() => {
      if (!this.bgmEnabled || !this.ctx || this.ctx.state !== 'running') return;
      this.playBgmStep();
    }, intervalMs);
  }

  private playBgmStep(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    if (this.mode === 'normal') {
      // Cheerful Japanese zoo marimba/plucky loop
      const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 392.0, 329.63];
      const freq = scale[this.bgmStep % scale.length];
      this.playTone(freq, 'triangle', 0.14, 0.045, now);
    } else if (this.mode === 'typhoon') {
      // Hype shonen guitar-like power riff + cheer pulse
      const riff = [220, 220, 261.63, 293.66, 329.63, 293.66, 392.0, 440.0];
      const freq = riff[this.bgmStep % riff.length];
      this.playTone(freq, 'sawtooth', 0.11, 0.055, now);
      if (this.bgmStep % 4 === 0) {
        this.playTone(110, 'square', 0.12, 0.05, now);
      }
    } else if (this.mode === 'winter') {
      // Gentle emotional piano notes
      const notes = [329.63, 293.66, 261.63, 246.94, 220.0, 261.63, 293.66, 196.0];
      const freq = notes[this.bgmStep % notes.length];
      this.playTone(freq, 'sine', 0.58, 0.06, now);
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

  public playWhip(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    // 1. Swoosh whoosh
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.12);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);

    // 2. Cute monkey effort grunt/chirp ("唔呀！/ キッ！")
    this.playMonkeyEffort(now);
  }

  public playMonkeyEffort(startTime?: number): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = startTime ?? this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(510, now + 0.14);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1150, now);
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
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.12);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playLevelClear(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [392.0, 493.88, 587.33, 783.99].forEach((f, i) => {
      this.playTone(f, 'triangle', 0.22, 0.11, now + i * 0.08);
    });
  }

  public playPageTurn(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone(620, 'sine', 0.07, 0.06, now);
  }

  public playPoofHit(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Cartoon "噗!" boing-pop
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.16);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playHugPulse(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone(523.25, 'sine', 0.14, 0.08, now);
  }

  public playTyphoonStart(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [261.63, 329.63, 392.0, 523.25, 659.25].forEach((f, idx) => {
      this.playTone(f, 'sawtooth', 0.18, 0.1, now + idx * 0.045);
    });
  }
}
