import * as THREE from 'three';

export type Easing = (t: number) => number;

export const easeOutCubic: Easing = (t) => 1 - Math.pow(1 - t, 3);
export const easeOutBack: Easing = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

interface ActiveTween {
  elapsed: number;
  duration: number;
  easing: Easing;
  onUpdate: (value: number) => void;
  onComplete?: () => void;
}

/**
 * Dependency-free tween manager updated in real time (remains active during hitstop).
 */
export class TweenManager {
  private readonly tweens: ActiveTween[] = [];

  public tween(
    durationSec: number,
    onUpdate: (value: number) => void,
    easing: Easing = easeOutCubic,
    onComplete?: () => void
  ): void {
    this.tweens.push({ elapsed: 0, duration: durationSec, easing, onUpdate, onComplete });
  }

  public squash(target: THREE.Object3D, squashY = 0.82, durationSec = 0.2): void {
    const startXZ = 1 / Math.sqrt(squashY);
    this.tween(
      durationSec,
      (k) => {
        const y = squashY + (1 - squashY) * k;
        const xz = startXZ + (1 - startXZ) * k;
        target.scale.set(xz, y, xz);
      },
      easeOutBack
    );
  }

  public update(delta: number): void {
    for (let i = this.tweens.length - 1; i >= 0; i -= 1) {
      const t = this.tweens[i];
      t.elapsed += delta;
      const k = Math.min(t.elapsed / t.duration, 1);
      t.onUpdate(t.easing(k));
      if (t.elapsed >= t.duration) {
        t.onComplete?.();
        this.tweens.splice(i, 1);
      }
    }
  }

  public clear(): void {
    this.tweens.length = 0;
  }
}

function pseudoNoise(t: number, seed: number): number {
  const x = Math.sin(t * 12.9898 + seed * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

/**
 * Deterministic trauma-squared camera shake rig (game-feel.md).
 */
export class ShakeRig {
  private trauma = 0;
  private time = 0;
  private readonly maxOffset = 0.48;
  private readonly maxRoll = 0.045;
  private readonly decay = 1.6;

  public addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  public reset(): void {
    this.trauma = 0;
  }

  public update(delta: number, camera: THREE.PerspectiveCamera): void {
    this.time += delta;
    this.trauma = Math.max(0, this.trauma - this.decay * delta);
    if (this.trauma <= 0) return;

    const shake = this.trauma * this.trauma;
    const freq = this.time * 32;
    camera.position.x += this.maxOffset * shake * pseudoNoise(freq, 1);
    camera.position.y += this.maxOffset * shake * pseudoNoise(freq, 2);
    camera.rotation.z += this.maxRoll * shake * pseudoNoise(freq, 3);
  }
}

interface PooledPopup {
  el: HTMLDivElement;
  active: boolean;
  life: number;
  maxLife: number;
  startX: number;
  startY: number;
}

/**
 * Pooled comic popup manager: reuses fixed DOM elements to avoid GC lag/stutter.
 */
export class PopupPool {
  private pool: PooledPopup[] = [];

  constructor(container: HTMLElement, count = 10) {
    for (let i = 0; i < count; i++) {
      const el = document.createElement('div');
      el.className = 'comic-pop';
      el.style.display = 'none';
      container.appendChild(el);
      this.pool.push({ el, active: false, life: 0, maxLife: 0.65, startX: 0, startY: 0 });
    }
  }

  public spawn(text: string, screenX: number, screenY: number, color = '#ffe14d'): void {
    let slot = this.pool.find((p) => !p.active);
    if (!slot) slot = this.pool[0];

    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.62;
    slot.startX = screenX;
    slot.startY = screenY;
    slot.el.textContent = text;
    slot.el.style.color = color;
    slot.el.style.display = 'block';
    slot.el.style.opacity = '1';
    slot.el.style.left = `${screenX}px`;
    slot.el.style.top = `${screenY}px`;
    slot.el.style.transform = 'translate(-50%, -50%) scale(0.75) rotate(-8deg)';
  }

  public update(delta: number): void {
    for (const p of this.pool) {
      if (!p.active) continue;
      p.life += delta;
      const t = p.life / p.maxLife;
      if (t >= 1) {
        p.active = false;
        p.el.style.display = 'none';
        continue;
      }
      const scale = t < 0.25 ? 0.6 + (t / 0.25) * 0.65 : 1.25 - (t - 0.25) * 0.35;
      const rise = t * 52;
      const opacity = t > 0.65 ? Math.max(0, 1 - (t - 0.65) / 0.35) : 1;
      p.el.style.top = `${p.startY - rise}px`;
      p.el.style.opacity = `${opacity}`;
      p.el.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(2)}) rotate(${t < 0.3 ? 6 : -4}deg)`;
    }
  }

  public clear(): void {
    for (const p of this.pool) {
      p.active = false;
      p.el.style.display = 'none';
    }
  }
}
