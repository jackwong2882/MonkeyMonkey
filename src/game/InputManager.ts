export interface InputState {
  jumpTriggered: boolean;
  isHugging: boolean;
  whipTriggered: boolean;
  typhoonTriggered: boolean;
}

/**
 * 2.5D Side-Scroller One-Handed Input Manager:
 * - Main Dual-Action Button: Tap (< 210ms) = Forward Whip Plushie; Hold (>= 210ms) = Hug Plushie.
 * - Jump Button (or tap canvas / W / ArrowUp): Jump over rocks & grab fruit arcs.
 * - Typhoon Button (when 100%) or E / Enter: Orangutan Typhoon.
 * - Desktop Spacebar mirrors Tap = Whip / Hold = Hug.
 */
export class InputManager {
  private btnDownAt = 0;
  private btnIsDown = false;
  private btnHeldHug = false;

  private spaceDownAt = 0;
  private spaceIsDown = false;
  private spaceHeldHug = false;

  private whipQueued = false;
  private jumpQueued = false;
  private typhoonQueued = false;

  private readonly tapThresholdMs = 260;
  private holdHugKey = false;

  public active = true;
  private mainBtn: HTMLElement;

  constructor() {
    this.mainBtn = document.getElementById('btn-main-action')!;
    this.bindKeyboard();
    this.bindButtons();
  }

  public clearState(): void {
    this.btnIsDown = false;
    this.btnHeldHug = false;
    this.spaceIsDown = false;
    this.spaceHeldHug = false;
    this.holdHugKey = false;
    this.whipQueued = false;
    this.jumpQueued = false;
    this.typhoonQueued = false;
    this.mainBtn.classList.remove('is-pressed', 'is-hugging');
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      if (!this.active || e.repeat) return;
      const code = e.code;

      if (code === 'Space') {
        e.preventDefault();
        this.spaceIsDown = true;
        this.spaceDownAt = performance.now();
        this.spaceHeldHug = false;
      } else if (code === 'KeyF' || code === 'KeyK') {
        e.preventDefault();
        this.whipQueued = true;
      } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyS' || code === 'ArrowDown') {
        e.preventDefault();
        this.holdHugKey = true;
      } else if (code === 'KeyW' || code === 'ArrowUp' || code === 'KeyJ') {
        e.preventDefault();
        this.jumpQueued = true;
      } else if (code === 'KeyE' || code === 'Enter') {
        this.typhoonQueued = true;
      }
    });

    window.addEventListener('keyup', (e) => {
      const code = e.code;
      if (code === 'Space') {
        if (this.active && this.spaceIsDown && performance.now() - this.spaceDownAt < this.tapThresholdMs && !this.spaceHeldHug) {
          this.whipQueued = true;
        }
        this.spaceIsDown = false;
        this.spaceHeldHug = false;
      } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyS' || code === 'ArrowDown') {
        this.holdHugKey = false;
      }
    });
  }

  private bindButtons(): void {
    this.mainBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!this.active) return;
      this.mainBtn.classList.add('is-pressed');
      this.btnIsDown = true;
      this.btnDownAt = performance.now();
      this.btnHeldHug = false;
    });

    const releaseMain = () => {
      if (!this.btnIsDown) return;
      this.mainBtn.classList.remove('is-pressed', 'is-hugging');
      if (this.active && performance.now() - this.btnDownAt < this.tapThresholdMs && !this.btnHeldHug) {
        this.whipQueued = true;
      }
      this.btnIsDown = false;
      this.btnHeldHug = false;
    };

    this.mainBtn.addEventListener('pointerup', releaseMain);
    this.mainBtn.addEventListener('pointercancel', releaseMain);
    this.mainBtn.addEventListener('pointerleave', releaseMain);

    const jumpBtn = document.getElementById('btn-jump')!;
    jumpBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!this.active) return;
      jumpBtn.classList.add('is-pressed');
      this.jumpQueued = true;
    });
    const releaseJump = () => jumpBtn.classList.remove('is-pressed');
    jumpBtn.addEventListener('pointerup', releaseJump);
    jumpBtn.addEventListener('pointercancel', releaseJump);

    const canvas = document.getElementById('game-canvas')!;
    canvas.addEventListener('pointerdown', () => {
      if (!this.active) return;
      this.jumpQueued = true;
    });

    const typhoonBtn = document.getElementById('btn-typhoon')!;
    typhoonBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!this.active) return;
      this.typhoonQueued = true;
    });
  }

  public sample(): InputState {
    if (!this.active) {
      return { jumpTriggered: false, isHugging: false, whipTriggered: false, typhoonTriggered: false };
    }

    const now = performance.now();
    if (this.btnIsDown && now - this.btnDownAt >= this.tapThresholdMs) {
      this.btnHeldHug = true;
      this.mainBtn.classList.add('is-hugging');
    }
    if (this.spaceIsDown && now - this.spaceDownAt >= this.tapThresholdMs) {
      this.spaceHeldHug = true;
    }

    const whipTriggered = this.whipQueued;
    this.whipQueued = false;

    const jumpTriggered = this.jumpQueued;
    this.jumpQueued = false;

    const typhoonTriggered = this.typhoonQueued;
    this.typhoonQueued = false;

    return {
      jumpTriggered,
      isHugging: this.btnHeldHug || this.spaceHeldHug || this.holdHugKey,
      whipTriggered,
      typhoonTriggered,
    };
  }
}
