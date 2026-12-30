export type TouchAction = 'light' | 'heavy' | 'jump' | 'dash' | 'shoot' | 'focus';

export interface TouchInputSnapshot {
  moveX: number; // -1..1
  moveY: number; // -1..1
  justPressed: Record<TouchAction, boolean>;
}

export class TouchControls {
  private overlay: HTMLElement | null;
  private stickZone: HTMLElement | null;
  private stickKnob: HTMLElement | null;
  private buttons: NodeListOf<HTMLButtonElement> | null;
  private enabled = false;
  private moveX = 0;
  private moveY = 0;
  private activeStickPointer: number | null = null;
  private stickCenterX = 0;
  private stickCenterY = 0;
  private queued: Record<TouchAction, boolean> = {
    light: false,
    heavy: false,
    jump: false,
    dash: false,
    shoot: false,
    focus: false,
  };

  constructor() {
    this.overlay = document.getElementById('touch-overlay');
    this.stickZone = document.getElementById('touch-stick-zone');
    this.stickKnob = document.getElementById('touch-stick-knob');
    this.buttons = document.querySelectorAll<HTMLButtonElement>('#touch-overlay .tbtn');

    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.setVisible(isTouch);
    this.bindEvents();
  }

  public isVisible(): boolean {
    return this.enabled;
  }

  public setVisible(visible: boolean): void {
    this.enabled = visible;
    if (this.overlay) {
      this.overlay.classList.toggle('visible', visible);
    }
    if (!visible) {
      this.moveX = 0;
      this.moveY = 0;
      this.resetKnob();
    }
  }

  public toggle(): boolean {
    this.setVisible(!this.enabled);
    return this.enabled;
  }

  public updateButtonStates(ammo: number, focusReady: boolean): void {
    if (!this.buttons) return;
    this.buttons.forEach((btn) => {
      const action = btn.dataset.action as TouchAction | undefined;
      if (action === 'shoot') {
        btn.classList.toggle('disabled', ammo <= 0);
      } else if (action === 'focus') {
        btn.classList.toggle('ready', focusReady);
        btn.classList.toggle('disabled', !focusReady);
      }
    });
  }

  public consumeSnapshot(): TouchInputSnapshot {
    const justPressed = { ...this.queued };
    this.queued.light = false;
    this.queued.heavy = false;
    this.queued.jump = false;
    this.queued.dash = false;
    this.queued.shoot = false;
    this.queued.focus = false;
    return {
      moveX: this.enabled ? this.moveX : 0,
      moveY: this.enabled ? this.moveY : 0,
      justPressed,
    };
  }

  private resetKnob(): void {
    if (this.stickKnob) {
      this.stickKnob.style.transform = 'translate(0px, 0px)';
    }
  }

  private bindEvents(): void {
    if (this.stickZone) {
      this.stickZone.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.activeStickPointer = e.pointerId;
        this.stickZone?.setPointerCapture(e.pointerId);
        const rect = this.stickZone!.getBoundingClientRect();
        this.stickCenterX = rect.left + rect.width / 2;
        this.stickCenterY = rect.top + rect.height / 2;
        this.updateStick(e.clientX, e.clientY);
      });
      this.stickZone.addEventListener('pointermove', (e) => {
        if (this.activeStickPointer !== e.pointerId) return;
        e.preventDefault();
        this.updateStick(e.clientX, e.clientY);
      });
      const releaseStick = (e: PointerEvent) => {
        if (this.activeStickPointer !== e.pointerId) return;
        this.activeStickPointer = null;
        this.moveX = 0;
        this.moveY = 0;
        this.resetKnob();
      };
      this.stickZone.addEventListener('pointerup', releaseStick);
      this.stickZone.addEventListener('pointercancel', releaseStick);
    }

    if (this.buttons) {
      this.buttons.forEach((btn) => {
        const action = btn.dataset.action as TouchAction | undefined;
        if (!action) return;
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          btn.classList.add('active');
          this.queued[action] = true;
        });
        const release = () => btn.classList.remove('active');
        btn.addEventListener('pointerup', release);
        btn.addEventListener('pointercancel', release);
        btn.addEventListener('pointerleave', release);
      });
    }
  }

  private updateStick(clientX: number, clientY: number): void {
    const maxRadius = 42;
    const dx = clientX - this.stickCenterX;
    const dy = clientY - this.stickCenterY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const ang = Math.atan2(dy, dx);
    const nx = dist > 6 ? (Math.cos(ang) * clamped) / maxRadius : 0;
    const ny = dist > 6 ? (Math.sin(ang) * clamped) / maxRadius : 0;
    this.moveX = nx;
    this.moveY = ny;
    if (this.stickKnob) {
      this.stickKnob.style.transform = `translate(${Math.round(nx * maxRadius)}px, ${Math.round(ny * maxRadius)}px)`;
    }
  }
}

export const touchControls = new TouchControls();
