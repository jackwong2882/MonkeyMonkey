export interface InputState {
  moveX: number;
  moveZ: number;
  isHugging: boolean;
  whipTriggered: boolean;
  typhoonTriggered: boolean;
}

/**
 * Unified Mobile Touch + Desktop Keyboard input manager.
 * - Supports virtual joystick (pointer events) + WASD/Arrows.
 * - Spacebar: short tap (< 220ms) = Whip Plushie; hold = Hug Plushie.
 */
export class InputManager {
  private keys = new Set<string>();
  private joyVec = { x: 0, z: 0 };
  private joyPointerId: number | null = null;
  private joyOrigin = { x: 0, y: 0 };
  private readonly joyMaxRadius = 42;

  private touchHugging = false;
  private spaceDownAt = 0;
  private spaceHeldHug = false;
  private whipQueued = false;
  private typhoonQueued = false;

  private joyBase: HTMLElement;
  private joyKnob: HTMLElement;

  constructor() {
    this.joyBase = document.getElementById('joystick-base')!;
    this.joyKnob = document.getElementById('joystick-knob')!;
    this.bindKeyboard();
    this.bindTouchJoystick();
    this.bindButtons();
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const code = e.code;
      this.keys.add(code);

      if (code === 'Space') {
        e.preventDefault();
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
        const heldMs = performance.now() - this.spaceDownAt;
        if (heldMs < 220 && !this.spaceHeldHug) {
          this.whipQueued = true;
        }
        this.spaceHeldHug = false;
      }
    });
  }

  private bindTouchJoystick(): void {
    this.joyBase.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.joyPointerId = e.pointerId;
      const rect = this.joyBase.getBoundingClientRect();
      this.joyOrigin = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
      this.joyBase.setPointerCapture(e.pointerId);
      this.updateJoystick(e.clientX, e.clientY);
    });

    this.joyBase.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      this.updateJoystick(e.clientX, e.clientY);
    });

    const resetJoy = (e: PointerEvent) => {
      if (e.pointerId !== this.joyPointerId) return;
      this.joyPointerId = null;
      this.joyVec.x = 0;
      this.joyVec.z = 0;
      this.joyKnob.style.transform = 'translate(-50%, -50%)';
    };

    this.joyBase.addEventListener('pointerup', resetJoy);
    this.joyBase.addEventListener('pointercancel', resetJoy);
  }

  private updateJoystick(clientX: number, clientY: number): void {
    const dx = clientX - this.joyOrigin.x;
    const dy = clientY - this.joyOrigin.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, this.joyMaxRadius);
    const angle = Math.atan2(dy, dx);

    const nx = dist > 2 ? (Math.cos(angle) * clamped) / this.joyMaxRadius : 0;
    const nz = dist > 2 ? (Math.sin(angle) * clamped) / this.joyMaxRadius : 0;

    this.joyVec.x = nx;
    this.joyVec.z = nz;

    const px = Math.cos(angle) * clamped;
    const py = Math.sin(angle) * clamped;
    this.joyKnob.style.transform = `translate(calc(-50% + ${px}px), calc(-50% + ${py}px))`;
  }

  private bindButtons(): void {
    const whipBtn = document.getElementById('btn-whip')!;
    const hugBtn = document.getElementById('btn-hug')!;
    const typhoonBtn = document.getElementById('btn-typhoon')!;

    whipBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      whipBtn.classList.add('is-pressed');
      this.whipQueued = true;
    });
    const releaseWhip = () => whipBtn.classList.remove('is-pressed');
    whipBtn.addEventListener('pointerup', releaseWhip);
    whipBtn.addEventListener('pointercancel', releaseWhip);

    hugBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      hugBtn.classList.add('is-pressed');
      this.touchHugging = true;
    });
    const releaseHug = () => {
      hugBtn.classList.remove('is-pressed');
      this.touchHugging = false;
    };
    hugBtn.addEventListener('pointerup', releaseHug);
    hugBtn.addEventListener('pointercancel', releaseHug);
    hugBtn.addEventListener('pointerleave', releaseHug);

    typhoonBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.typhoonQueued = true;
    });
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

    if (this.keys.has('Space') && performance.now() - this.spaceDownAt >= 220) {
      this.spaceHeldHug = true;
    }

    const moveX = Math.abs(this.joyVec.x) > 0.05 ? this.joyVec.x : kx;
    const moveZ = Math.abs(this.joyVec.z) > 0.05 ? this.joyVec.z : kz;

    const whipTriggered = this.whipQueued;
    this.whipQueued = false;

    const typhoonTriggered = this.typhoonQueued;
    this.typhoonQueued = false;

    return {
      moveX,
      moveZ,
      isHugging: this.touchHugging || this.spaceHeldHug,
      whipTriggered,
      typhoonTriggered,
    };
  }
}
