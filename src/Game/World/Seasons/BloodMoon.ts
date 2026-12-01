import type { CelestialEvents } from '../../../Types/celestial';
import type { DayPhase } from '../../../Types/dayNight';
import EventEmitter from '../../Core/EventEmitter';
import type DayNight from '../Sky/DayNight';
import type Calendar from './Calendar';

export default class BloodMoon {
  private static readonly WARNING = 'The air grows heavy...';

  private readonly calendar: Calendar;
  private readonly dayNight: DayNight;
  private lastPhase: DayPhase | null;

  public readonly events: EventEmitter<CelestialEvents>;
  public active: boolean;
  public scheduled: boolean;

  public constructor(calendar: Calendar, dayNight: DayNight) {
    this.calendar = calendar;
    this.dayNight = dayNight;
    this.events = new EventEmitter();
    this.lastPhase = null;
    this.active = false;
    this.scheduled = false;
    this.calendar.events.on('bloodMoonScheduled', this.onScheduled);
  }

  public force(): void {
    this.calendar.bloodMoonTonight = true;
    if (this.dayNight.phase === 'night' && !this.active) this.start();
    else if (this.dayNight.phase !== 'night') this.scheduled = true;
  }

  public cancel(): void {
    if (this.active) this.end();
    this.scheduled = false;
    this.calendar.bloodMoonTonight = false;
  }

  public update(): void {
    const phase = this.dayNight.phase;
    if (phase === this.lastPhase) return;
    this.lastPhase = phase;
    if (phase === 'night' && !this.active && this.calendar.bloodMoonTonight) {
      this.start();
    }
    if (phase === 'dawn' && this.active) this.end();
  }

  public destroy(): void {
    this.calendar.events.off('bloodMoonScheduled', this.onScheduled);
    this.events.destroy();
  }

  private readonly onScheduled = (): void => {
    this.scheduled = true;
    this.events.emit('warning', { message: BloodMoon.WARNING });
  };

  private start(): void {
    this.active = true;
    this.scheduled = false;
    this.dayNight.enableBloodMoon();
    this.events.emit('start');
  }

  private end(): void {
    this.active = false;
    this.dayNight.disableBloodMoon();
    this.calendar.bloodMoonTonight = false;
    this.events.emit('end');
  }
}
