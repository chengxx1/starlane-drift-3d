import * as THREE from 'three';

export type Easing = (t: number) => number;

export const easeInQuad: Easing = (t) => t * t;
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

export class TweenManager {
  private readonly tweens: ActiveTween[] = [];

  public tween(
    durationSec: number,
    onUpdate: (value: number) => void,
    easing: Easing = easeOutCubic,
    onComplete?: () => void,
  ): void {
    this.tweens.push({ elapsed: 0, duration: durationSec, easing, onUpdate, onComplete });
  }

  public clear(): void {
    this.tweens.length = 0;
  }

  public update(realDelta: number): void {
    for (let i = this.tweens.length - 1; i >= 0; i -= 1) {
      const t = this.tweens[i];
      t.elapsed += realDelta;
      const k = Math.min(t.elapsed / t.duration, 1);
      t.onUpdate(t.easing(k));
      if (t.elapsed >= t.duration) {
        t.onComplete?.();
        this.tweens.splice(i, 1);
      }
    }
  }
}

function pseudoNoise(t: number, seed: number): number {
  const x = Math.sin(t * 12.9898 + seed * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

/**
 * Trauma-based camera shake: offset & roll scale with trauma^2 and decay in real time.
 */
export class ShakeRig {
  private trauma = 0;
  private time = 0;

  private readonly decay = 1.65;
  private readonly maxOffset = 0.62;
  private readonly maxRoll = 0.085;

  public addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + Math.max(0, amount));
  }

  public reset(): void {
    this.trauma = 0;
  }

  public apply(realDelta: number, camera: THREE.PerspectiveCamera): void {
    this.time += realDelta;
    this.trauma = Math.max(0, this.trauma - this.decay * realDelta);
    if (this.trauma <= 0.0001) return;

    const shake = this.trauma * this.trauma;
    const freq = this.time * 34;
    camera.position.x += this.maxOffset * shake * pseudoNoise(freq, 1.3);
    camera.position.y += this.maxOffset * 0.72 * shake * pseudoNoise(freq, 2.7);
    camera.rotation.z += this.maxRoll * shake * pseudoNoise(freq, 4.1);
  }
}

/**
 * Single-owner Hitstop controller that cleanly handles overlapping stops and always restores 1.0.
 */
export class HitstopController {
  private remaining = 0;
  private timeScale = 1;

  public trigger(durationSec: number, slowScale = 0.06): void {
    if (durationSec <= 0) return;
    this.remaining = Math.max(this.remaining, durationSec);
    this.timeScale = Math.min(this.timeScale, Math.max(0.02, slowScale));
  }

  public reset(): void {
    this.remaining = 0;
    this.timeScale = 1;
  }

  public step(realDelta: number): number {
    if (this.remaining > 0) {
      this.remaining -= realDelta;
      if (this.remaining <= 0) {
        this.remaining = 0;
        this.timeScale = 1;
      }
    }
    return this.timeScale;
  }

  public get isActive(): boolean {
    return this.remaining > 0;
  }
}
