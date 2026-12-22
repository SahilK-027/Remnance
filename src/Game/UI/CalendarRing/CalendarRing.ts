import './calendarRing.scss';
import { CALENDAR_RING } from '../../../Config/minimap';
import { TITLE_SCREEN } from '../../../Config/titleScreen';
import type { CalendarRingEvents } from '../../../Types/minimap';
import EventEmitter from '../../Core/EventEmitter';
import { linkIcons, setIcon } from '../../Utils/icons';
import { elementFromTemplate, templatePart } from '../../Utils/template';
import type Calendar from '../../World/Seasons/Calendar';
import template from './calendarRing.html?raw';

export default class CalendarRing {
  private readonly element: HTMLElement;
  private readonly glyph: SVGUseElement;
  private readonly bead: SVGElement;
  private readonly time: HTMLElement;
  private readonly date: HTMLElement;
  private readonly plate: HTMLButtonElement;
  private readonly calendar: Calendar;
  private minute: number; // shown minute of the day, -1 before the first
  private isNight: boolean;

  public readonly events: EventEmitter<CalendarRingEvents>;

  public constructor(host: HTMLElement, calendar: Calendar) {
    this.element = elementFromTemplate(template, 'CalendarRing');
    linkIcons(this.element);
    this.glyph = templatePart(
      this.element,
      '.calendar-ring-glyph',
      SVGUseElement,
      'CalendarRing',
    );
    this.bead = templatePart(
      this.element,
      '.calendar-ring-bead',
      SVGElement,
      'CalendarRing',
    );
    this.time = templatePart(
      this.element,
      '.calendar-ring-time',
      HTMLElement,
      'CalendarRing',
    );
    this.date = templatePart(
      this.element,
      '.calendar-ring-date',
      HTMLElement,
      'CalendarRing',
    );
    this.calendar = calendar;
    this.minute = -1;
    this.isNight = false;
    this.plate = templatePart(
      this.element,
      '.calendar-ring-plate',
      HTMLButtonElement,
      'CalendarRing',
    );
    this.events = new EventEmitter();
    this.plate.addEventListener('click', this.onPlate);
    this.showDay();
    calendar.events.on('dayChanged', this.onDay);
    calendar.events.on('seasonChanged', this.onSeason);
    host.append(this.element);
  }

  public get timeText(): string {
    return this.time.textContent;
  }

  public set hidden(hidden: boolean) {
    this.element.hidden = hidden;
  }

  public set isCalendarOpen(isOpen: boolean) {
    this.plate.classList.toggle('on', isOpen);
  }

  public update(hour: number): void {
    const minute = Math.floor((((hour % 24) + 24) % 24) * 60);
    if (minute === this.minute) return;
    this.minute = minute;
    const hours = Math.floor(minute / 60);
    this.time.textContent = `${String(hours).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
    const [x, y] = CalendarRing.point(((minute / 60 - 12) / 24) * 360);
    this.bead.setAttribute(
      'transform',
      `translate(${x.toFixed(1)} ${y.toFixed(1)})`,
    );
    const isNight =
      hours < CALENDAR_RING.nightEnd || hours >= CALENDAR_RING.nightStart;
    if (isNight === this.isNight) return;
    this.isNight = isNight;
    this.element.classList.toggle('night', isNight);
  }

  public destroy(): void {
    this.calendar.events.off('dayChanged', this.onDay);
    this.calendar.events.off('seasonChanged', this.onSeason);
    this.plate.removeEventListener('click', this.onPlate);
    this.events.destroy();
    this.element.remove();
  }

  private showDay(): void {
    const { season, dayInSeason } = this.calendar;
    this.element.dataset.season = season;
    setIcon(this.glyph, `season-${season}`);
    this.date.textContent = `${TITLE_SCREEN.seasonNames[season]} · day ${String(dayInSeason)}`;
  }

  private readonly onPlate = (): void => {
    this.plate.blur();
    this.events.emit('pressed');
  };

  private readonly onDay = (): void => {
    this.showDay();
  };

  private readonly onSeason = (): void => {
    this.showDay();
    this.element.classList.remove('changed');
    requestAnimationFrame(() => {
      this.element.classList.add('changed');
    });
  };

  private static point(degrees: number): [number, number] {
    const { centre, radius } = CALENDAR_RING;
    const angle = (degrees * Math.PI) / 180;
    return [
      centre + Math.sin(angle) * radius,
      centre - Math.cos(angle) * radius,
    ];
  }
}
