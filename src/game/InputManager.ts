export interface InputState {
  moveX: number;
  moveZ: number;
  hasManualMove: boolean;
  isHugging: boolean;
  whipTriggered: boolean;
  typhoonTriggered: boolean;
}

/**
 * Option 1 One-Handed Input Manager:
 * - Primary play requires ONLY 1 thumb button (#btn-main-action):
 *     Tap (< 210ms) = Whip Plushie
 *     Hold (>= 210ms) = Hug Plushie (#がんばれパンチ)
 *   Plus #btn-typhoon when 100% charged.
 * - Optional swipe/drag anywhere on canvas (or WASD/Arrows) to nudge direction.
 * - Desktop Spacebar mirrors the exact same Tap = Whip / Hold = Hug behavior.
 */
export class InputManager {
  private keys = new Set<string>();
  private swipeVec = { x: 0, z: 0 };
  private swipePointerId: number | null = null;
  private swipeOrigin = { x: 0, y: 0 };

  private btnDownAt = 0;
  private btnIsDown = false;
  private btnHeldHug = false;

  private spaceDownAt = 0;
  private spaceIsDown = false;
  private spaceHeldHug = false;

  private whipQueued = false;
  private typhoonQueued = false;

  private mainBtn: HTMLElement;

  constructor() {
    this.mainBtn = document.getElementById('btn-main-action')!;
    this.bindKeyboard();
    this.bindMainButton();
    this.bindOptionalCanvasSwipe();
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const code = e.code;
      this.keys.add(code);

      if (code === 'Space') {
        e.preventDefault();
        this.spaceIsDown = true;
        this.spaceDownAt = performance.now();
        this.spaceHeldHug = false;
      } else if (code === 'KeyE' || code === 'Enter') {
        this.typhoonQueued = true;
      }
    });

    window.addEventListener('keyup', (e) => {
      const code = e.code;
      this.keys.delete(code);

      if (code === 'Space') {
        if (this.spaceIsDown && performance.now() - this.spaceDownAt < 210 && !this.spaceHeldHug) {
          this.whipQueued = true;
        }
        this.spaceIsDown = false;
        this.spaceHeldHug = false;
      }
    });
  }

  private bindMainButton(): void {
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

    const typhoonBtn = document.getElementById('btn-typhoon')!;
    typhoonBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.typhoonQueued = true;
    });
  }

  private bindOptionalCanvasSwipe(): void {
    const canvas = document.getElementById('game-canvas')!;
    canvas.addEventListener('pointerdown', (e) => {
      this.swipePointerId = e.pointerId;
      this.swipeOrigin = { x: e.clientX, y: e.clientY };
    });

    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.swipePointerId) return;
      const dx = e.clientX - this.swipeOrigin.x;
      const dy = e.clientY - this.swipeOrigin.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 14) {
        this.swipeVec.x = dx / dist;
        this.swipeVec.z = dy / dist;
      }
    });

    const resetSwipe = (e: PointerEvent) => {
      if (e.pointerId !== this.swipePointerId) return;
      this.swipePointerId = null;
      this.swipeVec.x = 0;
      this.swipeVec.z = 0;
    };
    canvas.addEventListener('pointerup', resetSwipe);
    canvas.addEventListener('pointercancel', resetSwipe);
  }

  public sample(): InputState {
    let kx = 0;
    let kz = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) kz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) kz += 1;

    if (kx !== 0 && kz !== 0) {
      const inv = 1 / Math.SQRT2;
      kx *= inv;
      kz *= inv;
    }

    const now = performance.now();
    if (this.btnIsDown && now - this.btnDownAt >= 210) {
      this.btnHeldHug = true;
      this.mainBtn.classList.add('is-hugging');
    }
    if (this.spaceIsDown && now - this.spaceDownAt >= 210) {
      this.spaceHeldHug = true;
    }

    const hasSwipe = Math.hypot(this.swipeVec.x, this.swipeVec.z) > 0.1;
    const hasKeys = kx !== 0 || kz !== 0;

    const whipTriggered = this.whipQueued;
    this.whipQueued = false;

    const typhoonTriggered = this.typhoonQueued;
    this.typhoonQueued = false;

    return {
      moveX: hasSwipe ? this.swipeVec.x : kx,
      moveZ: hasSwipe ? this.swipeVec.z : kz,
      hasManualMove: hasSwipe || hasKeys,
      isHugging: this.btnHeldHug || this.spaceHeldHug,
      whipTriggered,
      typhoonTriggered,
    };
  }
}
