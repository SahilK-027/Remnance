import { CALENDAR } from '../../../Config/calendar';
import { DAY_NIGHT } from '../../../Config/dayNight';
import type { TimeSave } from '../../../Types/save';
import type { CalendarEvents, Season } from '../../../Types/seasons';
import EventEmitter from '../../Core/EventEmitter';
import { seasonOfDay } from '../../Utils/season';

export default class Calendar {
  private static readonly MIDNIGHT_BEFORE = 23; // h, last hour seen before a wrap
  private static readonly MIDNIGHT_AFTER = 1; // h, first hour seen after a wrap
  private static readonly MOON_PHASES = 8;

  private lastHour: number;

  public readonly events: EventEmitter<CalendarEvents>;
  public readonly daysPerYear: number;
  public day: number; // 1 to daysPerYear
  public year: number;
  public season: Season;
  public lastBloodMoonDay: number; // total days elapsed at the last blood moon
  public bloodMoonTonight: boolean;
  public auroraTonight: boolean;

  public constructor() {
    this.events = new EventEmitter();
    this.daysPerYear = CALENDAR.daysPerSeason * CALENDAR.seasons.length;
    this.day = this.wrapDay(CALENDAR.startDay);
    this.year = 1;
    this.season = seasonOfDay(this.day);
    this.lastBloodMoonDay = this.totalDays;
    this.lastHour = 0;
    this.bloodMoonTonight = false;
    this.auroraTonight = false;
  }

  public get dayInSeason(): number {
    return ((this.day - 1) % CALENDAR.daysPerSeason) + 1;
  }

  public get totalDays(): number {
    return this.day - 1 + (this.year - 1) * this.daysPerYear;
  }

  public get dateText(): string {
    return `Year ${String(this.year)}, ${this.season} - Day ${String(this.dayInSeason)}`;
  }

  public moonNight(hour: number): number {
    const inPreviousNight = hour < DAY_NIGHT.dawnEnd;
    const wrapPending =
      hour < Calendar.MIDNIGHT_AFTER &&
      this.lastHour > Calendar.MIDNIGHT_BEFORE;
    const { daysPerSeason, fullMoonDay } = CALENDAR;
    const day = this.dayInSeason - (inPreviousNight && !wrapPending ? 1 : 0);
    const dayInSeason = ((day - 1 + daysPerSeason) % daysPerSeason) + 1;
    const phases = Calendar.MOON_PHASES;
    return (((dayInSeason - fullMoonDay) % phases) + phases) % phases;
  }

  public restore(saved: TimeSave, hour: number): void {
    if (saved.day > this.daysPerYear) return;
    this.day = saved.day;
    this.year = saved.year;
    this.season = seasonOfDay(this.day);
    this.lastBloodMoonDay = saved.lastBloodMoonDay;
    this.lastHour = hour;
    this.checkBloodMoon();
  }

  public start(): void {
    this.checkAurora();
  }

  public snapshot(hour: number, dayCount: number): Omit<TimeSave, 'rainbow'> {
    return {
      hour,
      dayCount,
      day: this.day,
      year: this.year,
      lastBloodMoonDay: this.lastBloodMoonDay,
    };
  }

  public setDay(day: number): void {
    this.day = Math.max(1, Math.min(day, this.daysPerYear));
    this.season = seasonOfDay(this.day);
    this.bloodMoonTonight = false;
    this.auroraTonight = false;
    this.emitDay();
  }

  public skipToNextSeason(): void {
    const target = this.day + CALENDAR.daysPerSeason - this.dayInSeason + 1;
    const yearsAdvanced = Math.floor((target - 1) / this.daysPerYear);
    const from = this.season;
    this.year += yearsAdvanced;
    this.day = this.wrapDay(target);
    this.season = seasonOfDay(this.day);
    this.bloodMoonTonight = false;
    this.auroraTonight = false;
    if (yearsAdvanced > 0) this.events.emit('yearChanged', { year: this.year });
    this.events.emit('seasonChanged', { from, to: this.season });
    this.emitDay();
  }

  public daysUntil(event: 'bloodMoon' | 'aurora'): number | null {
    const perSeason = CALENDAR.daysPerSeason;
    const winterFullMoon = 3 * perSeason + CALENDAR.fullMoonDay;
    for (let ahead = 0; ahead <= this.daysPerYear * 2; ahead++) {
      const absolute = (this.year - 1) * this.daysPerYear + this.day + ahead;
      const year = Math.floor((absolute - 1) / this.daysPerYear) + 1;
      const day = ((absolute - 1) % this.daysPerYear) + 1;
      const isMatch =
        event === 'bloodMoon'
          ? day === CALENDAR.fullMoonDay && year % 2 === 1
          : day === winterFullMoon;
      if (isMatch) return ahead;
    }
    return null;
  }

  public update(hour: number): void {
    if (
      hour < Calendar.MIDNIGHT_AFTER &&
      this.lastHour > Calendar.MIDNIGHT_BEFORE
    ) {
      this.advanceDay();
    }
    this.lastHour = hour;
  }

  public destroy(): void {
    this.events.destroy();
  }

  private advanceDay(): void {
    this.bloodMoonTonight = false;
    this.auroraTonight = false;
    this.day++;
    if (this.day > this.daysPerYear) {
      this.day = 1;
      this.year++;
      this.events.emit('yearChanged', { year: this.year });
    }
    const season = seasonOfDay(this.day);
    if (season !== this.season) {
      const from = this.season;
      this.season = season;
      this.events.emit('seasonChanged', { from, to: season });
    }
    this.checkBloodMoon();
    this.checkAurora();
    this.emitDay();
  }

  private checkBloodMoon(): void {
    const isFullMoon = this.dayInSeason === CALENDAR.fullMoonDay;
    const isOddYear = this.year % 2 === 1;
    if (this.season !== 'spring' || !isFullMoon || !isOddYear) return;
    this.bloodMoonTonight = true;
    this.lastBloodMoonDay = this.totalDays;
    this.events.emit('bloodMoonScheduled');
  }

  private checkAurora(): void {
    const isFullMoon = this.dayInSeason === CALENDAR.fullMoonDay;
    if (this.season !== 'winter' || !isFullMoon) return;
    this.auroraTonight = true;
    this.events.emit('auroraScheduled');
  }

  private emitDay(): void {
    this.events.emit('dayChanged', {
      day: this.day,
      season: this.season,
      year: this.year,
    });
  }

  private wrapDay(day: number): number {
    return (
      ((((day - 1) % this.daysPerYear) + this.daysPerYear) % this.daysPerYear) +
      1
    );
  }
}
