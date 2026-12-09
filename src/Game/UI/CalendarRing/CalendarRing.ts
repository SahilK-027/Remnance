import './calendarRing.scss';
import { CALENDAR } from '../../../Config/calendar';
import { NOTICES } from '../../../Config/hud';
import { CALENDAR_RING } from '../../../Config/minimap';
import { TITLE_SCREEN } from '../../../Config/titleScreen';
import { elementFromTemplate, templatePart } from '../../Utils/template';
import type Calendar from '../../World/Seasons/Calendar';
import template from './calendarRing.html?raw';

export default class CalendarRing {
  private static readonly SVG = 'http://www.w3.org/2000/svg';

  private readonly element: HTMLElement;
  private readonly medal: SVGElement;
  private readonly glyph: SVGUseElement;
  private readonly bead: SVGElement;
  private readonly time: HTMLElement;
  private readonly date: HTMLElement;
  private readonly pips: SVGCircleElement[];
  private readonly calendar: Calendar;
  private minute: number; // shown minute of the day, -1 before the first
  private isNight: boolean;

  public constructor(host: HTMLElement, calendar: Calendar) {
    this.element = elementFromTemplate(template, 'CalendarRing');
    this.medal = templatePart(
      this.element,
      '.calendar-ring-medal',
      SVGElement,
      'CalendarRing',
    );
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
    this.pips = this.setPips();
    this.setMedal();
    this.showDay();
    calendar.events.on('dayChanged', this.onDay);
    calendar.events.on('seasonChanged', this.onSeason);
    host.append(this.element);
  }

  public set hidden(hidden: boolean) {
    this.element.hidden = hidden;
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
    this.element.remove();
  }

  private setPips(): SVGCircleElement[] {
    const group = templatePart(
      this.element,
      '.calendar-ring-pips',
      SVGElement,
      'CalendarRing',
    );
    const pips: SVGCircleElement[] = [];
    for (let i = 0; i < CALENDAR.daysPerSeason; i++) {
      const [x, y] = CalendarRing.point(
        CALENDAR_RING.medalAngle +
          CALENDAR_RING.pipStart +
          i * CALENDAR_RING.pipStep,
        CALENDAR_RING.medalDistance + CALENDAR_RING.pipLift,
      );
      const pip = document.createElementNS(CalendarRing.SVG, 'circle');
      pip.classList.add('calendar-ring-pip');
      pip.setAttribute('cx', x.toFixed(2));
      pip.setAttribute('cy', y.toFixed(2));
      pip.setAttribute('r', String(CALENDAR_RING.pipRadius));
      group.append(pip);
      pips.push(pip);
    }
    return pips;
  }

  private setMedal(): void {
    const [x, y] = CalendarRing.point(
      CALENDAR_RING.medalAngle,
      CALENDAR_RING.medalDistance,
    );
    this.medal.setAttribute(
      'transform',
      `translate(${x.toFixed(2)} ${y.toFixed(2)})`,
    );
  }

  private showDay(): void {
    const { season, dayInSeason } = this.calendar;
    this.element.dataset.season = season;
    this.glyph.setAttribute('href', `${NOTICES.iconSheet}#season-${season}`);
    this.date.textContent = `${TITLE_SCREEN.seasonNames[season]} · day ${String(dayInSeason)}`;
    this.pips.forEach((pip, index) => {
      pip.classList.toggle('on', index < dayInSeason);
    });
  }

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

  private static point(
    degrees: number,
    radius: number = CALENDAR_RING.radius,
  ): [number, number] {
    const angle = (degrees * Math.PI) / 180;
    return [
      CALENDAR_RING.centre + Math.sin(angle) * radius,
      CALENDAR_RING.centre - Math.cos(angle) * radius,
    ];
  }
}
