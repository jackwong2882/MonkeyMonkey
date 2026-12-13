export interface InputState {
  jumpTriggered: boolean;
  isHugging: boolean;
  whipTriggered: boolean;
  typhoonTriggered: boolean;
}

/**
 * 2.5D Side-Scroller One-Handed Input Manager:
 * - Main Dual-Action Button: Tap (< 210ms) = Forward Whip Plushie; Hold (>= 210ms) = Hug Plushie.
 * - Jump Button (or tap canvas / W / ArrowUp): Jump over rocks.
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

  private mainBtn: HTMLElement;

  constructor() {
    this.mainBtn = document.getElementById('btn-main-action')!;
    this.bindKeyboard();
    this.bindButtons();
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const code = e.code;

      if (code === 'Space') {
        e.preventDefault();
        this.spaceIsDown = true;
        this.spaceDownAt = performance.now();
        this.spaceHeldHug = false;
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
        if (this.spaceIsDown && performance.now() - this.spaceDownAt < 210 && !this.spaceHeldHug) {
          this.whipQueued = true;
        }
        this.spaceIsDown = false;
        this.spaceHeldHug = false;
      }
    });
  }

  private bindButtons(): void {
    this.mainBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.mainBtn.classList.add('is-pressed');
      this.btnIsDown = true;
      this.btnDownAt = performance.now();
      this.btnHeldHug = false;
    });

    const releaseMain = () => {
      if (!this.btnIsDown) return;
      this.mainBtn.classList.remove('is-pressed', 'is-hugging');
      if (performance.now() - this.btnDownAt < 210 && !this.btnHeldHug) {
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
      jumpBtn.classList.add('is-pressed');
      this.jumpQueued = true;
    });
    const releaseJump = () => jumpBtn.classList.remove('is-pressed');
    jumpBtn.addEventListener('pointerup', releaseJump);
    jumpBtn.addEventListener('pointercancel', releaseJump);

    // Tapping the game canvas also jumps for effortless one-thumb play
    const canvas = document.getElementById('game-canvas')!;
    canvas.addEventListener('pointerdown', () => {
      this.jumpQueued = true;
    });

    const typhoonBtn = document.getElementById('btn-typhoon')!;
    typhoonBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.typhoonQueued = true;
    });
  }

  public sample(): InputState {
    const now = performance.now();
    if (this.btnIsDown && now - this.btnDownAt >= 210) {
      this.btnHeldHug = true;
      this.mainBtn.classList.add('is-hugging');
    }
    if (this.spaceIsDown && now - this.spaceDownAt >= 210) {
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
      isHugging: this.btnHeldHug || this.spaceHeldHug,
      whipTriggered,
      typhoonTriggered,
    };
  }
}
