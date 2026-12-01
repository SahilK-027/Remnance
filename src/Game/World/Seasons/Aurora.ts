import * as THREE from 'three';
import { AURORA } from '../../../Config/aurora';
import type { CelestialEvents } from '../../../Types/celestial';
import type { DayPhase } from '../../../Types/dayNight';
import EventEmitter from '../../Core/EventEmitter';
import type DayNight from '../Sky/DayNight';
import type Calendar from './Calendar';

export default class Aurora {
  private static readonly WARNING = 'The northern lights dance above...';

  private readonly calendar: Calendar;
  private readonly dayNight: DayNight;
  private lastPhase: DayPhase | null;
  private fading: boolean;
  private fade: number; // 0 to 1 before easing
  private checked: boolean; // first update looked at tonight's schedule

  public readonly events: EventEmitter<CelestialEvents>;
  public active: boolean;
  public scheduled: boolean;
  public brightness: number; // eased fade, 0 to 1

  public constructor(calendar: Calendar, dayNight: DayNight) {
    this.calendar = calendar;
    this.dayNight = dayNight;
    this.events = new EventEmitter();
    this.lastPhase = null;
    this.fading = false;
    this.fade = 0;
    this.checked = false;
    this.active = false;
    this.scheduled = false;
    this.brightness = 0;
    this.calendar.events.on('auroraScheduled', this.onScheduled);
  }

  public force(): void {
    this.calendar.auroraTonight = true;
    if (this.dayNight.phase === 'night' && !this.active) this.start();
    else if (this.dayNight.phase !== 'night') this.scheduled = true;
  }

  public cancel(): void {
    if (this.active) this.end();
    this.scheduled = false;
    this.calendar.auroraTonight = false;
  }

  public update(delta: number): void {
    if (!this.checked) this.checkTonight();
    const phase = this.dayNight.phase;
    if (phase !== this.lastPhase) {
      this.lastPhase = phase;
      if (phase === 'night') this.tryStart();
      if (phase === 'dawn' && this.active) this.end();
    }
    this.updateFade(delta);
  }

  public destroy(): void {
    this.calendar.events.off('auroraScheduled', this.onScheduled);
    this.events.destroy();
  }

  private readonly onScheduled = (): void => {
    this.scheduled = true;
    this.tryStart();
    if (this.active) return;
    this.events.emit('warning', { message: Aurora.WARNING });
  };

  private checkTonight(): void {
    this.checked = true;
    if (!this.calendar.auroraTonight) return;
    this.tryStart();
    if (this.active) return;
    this.scheduled = true;
    this.events.emit('warning', { message: Aurora.WARNING });
  }

  private tryStart(): void {
    if (this.active || !this.calendar.auroraTonight) return;
    if (this.dayNight.phase !== 'night') return;
    this.start();
  }

  private start(): void {
    this.active = true;
    this.scheduled = false;
    this.fading = false;
    this.fade = 0;
    this.events.emit('start');
  }

  private end(): void {
    this.active = false;
    this.fading = true;
    this.fade = 1;
    this.calendar.auroraTonight = false;
    this.events.emit('end');
  }

  private updateFade(delta: number): void {
    if (this.active) this.fade = Math.min(1, this.fade + delta / AURORA.fadeIn);
    else if (this.fading) {
      this.fade = Math.max(0, this.fade - delta / AURORA.fadeOut);
      if (this.fade === 0) this.fading = false;
    }
    this.brightness = THREE.MathUtils.smoothstep(this.fade, 0, 1);
  }
}
