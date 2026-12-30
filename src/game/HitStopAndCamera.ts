// Single-owner Hit-Stop & Trauma-Based Screen Shake (game-feel skill compliant).
// Decays shake strictly on real unscaled wall-clock time so shake never freezes off-centre during hit-stop.

export interface AccessibilitySettings {
  shakeStrength: number; // 0.0 .. 1.0
  reduceFlashing: boolean;
}

export class HitStopAndCamera {
  private hitStopUntilMs = 0;
  private trauma = 0;
  private phase = 0;
  private lastWallMs = 0;
  public offsetX = 0;
  public offsetY = 0;
  public settings: AccessibilitySettings = {
    shakeStrength: 0.85,
    reduceFlashing: false,
  };

  public reset(): void {
    this.hitStopUntilMs = 0;
    this.trauma = 0;
    this.offsetX = 0;
    this.offsetY = 0;
    this.lastWallMs = performance.now();
  }

  public triggerHitStop(durationMs: number): void {
    if (durationMs <= 0) return;
    const now = performance.now();
    // Skip re-extending if already frozen unless new freeze is longer; single deadline prevents overlap bugs
    this.hitStopUntilMs = Math.max(this.hitStopUntilMs, now + Math.min(durationMs, 140));
  }

  public isFrozen(): boolean {
    return performance.now() < this.hitStopUntilMs;
  }

  public addTrauma(amount: number): void {
    if (this.settings.shakeStrength <= 0) return;
    this.trauma = Math.min(1, this.trauma + Math.max(0, amount));
  }

  public updateShake(): void {
    const now = performance.now();
    const dt = this.lastWallMs > 0 ? Math.min(0.05, (now - this.lastWallMs) / 1000) : 1 / 60;
    this.lastWallMs = now;

    if (this.trauma <= 0.001 || this.settings.shakeStrength <= 0) {
      this.trauma = 0;
      this.offsetX = 0;
      this.offsetY = 0;
      return;
    }

    this.trauma = Math.max(0, this.trauma - 2.3 * dt);
    const mag = this.trauma * this.trauma * this.settings.shakeStrength;
    this.phase += dt * 44;
    this.offsetX = Math.round(Math.sin(this.phase * 1.7) * 11 * mag);
    this.offsetY = Math.round(Math.sin(this.phase * 2.3) * 7 * mag);
  }
}
