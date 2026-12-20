import './calendarPopup.scss';
import { CALENDAR } from '../../../Config/calendar';
import { CALENDAR_POPUP } from '../../../Config/minimap';
import { TITLE_SCREEN } from '../../../Config/titleScreen';
import type { CalendarEntry } from '../../../Types/minimap';
import { iconHref, linkIcons, setIcon } from '../../Utils/icons';
import {
  clonePart,
  elementFromTemplate,
  svgElement,
  templatePart,
} from '../../Utils/template';
import type Calendar from '../../World/Seasons/Calendar';
import template from './calendarPopup.html?raw';

export default class CalendarPopup {
  private static readonly CENTRE = 200; // svg units, wheel centre in its 400 box
  private static readonly BAND_RADIUS = 160; // svg units, season band ring
  private static readonly BAND_WIDTH = 30; // svg units
  private static readonly BAND_GAP = 1.5; // degrees left bare at each band end
  private static readonly GLYPH_SIZE = 22; // svg units
  private static readonly BEAD_RADIUS = 124; // svg units, day bead ring
  private static readonly FULL_MOON_RADIUS = 92; // svg units, full-moon dot ring
  private static readonly TONIGHT_SHADOW_SCALE = 3; // the centre moon is 3x a row disc
  private static readonly SHADOW_MIN = 6; // svg units a crescent shadow keeps off the disc centre
  private static readonly SHADOW_FULL = 13; // svg units a shadow sits one day off full
  private static readonly SHADOW_STEP = 7; // svg units the shadow moves per further day

  private readonly element: HTMLElement;
  private readonly button: HTMLButtonElement;
  private readonly panel: HTMLElement;
  private readonly year: HTMLElement;
  private readonly date: HTMLElement;
  private readonly marks: SVGGElement;
  private readonly tonightLit: SVGCircleElement;
  private readonly tonightShadow: SVGCircleElement;
  private readonly wheelDay: SVGTextElement;
  private readonly list: HTMLElement;
  private readonly note: HTMLElement;
  private readonly moons: HTMLElement;
  private readonly calendar: Calendar;
  private open: boolean;
  private selected: number; // index into the coming-up list
  private hour: number;
  private minute: number; // shown minute of the day, -1 forces a redraw

  public constructor(host: HTMLElement, calendar: Calendar) {
    this.element = elementFromTemplate(template, 'CalendarPopup');
    linkIcons(this.element);
    this.button = templatePart(
      this.element,
      '.calendar-popup-button',
      HTMLButtonElement,
      'CalendarPopup',
    );
    this.panel = this.part('.calendar-popup-panel');
    this.year = this.part('.calendar-popup-year');
    this.date = this.part('.calendar-popup-date');
    this.list = this.part('.calendar-popup-events');
    this.note = this.part('.calendar-popup-note');
    this.moons = this.part('.calendar-popup-moons');
    this.marks = templatePart(
      this.element,
      '.calendar-popup-wheel-marks',
      SVGGElement,
      'CalendarPopup',
    );
    this.tonightLit = templatePart(
      this.element,
      '.calendar-popup-tonight-lit',
      SVGCircleElement,
      'CalendarPopup',
    );
    this.tonightShadow = templatePart(
      this.element,
      '.calendar-popup-tonight-shadow',
      SVGCircleElement,
      'CalendarPopup',
    );
    this.wheelDay = templatePart(
      this.element,
      '.calendar-popup-wheel-day',
      SVGTextElement,
      'CalendarPopup',
    );
    this.calendar = calendar;
    this.open = false;
    this.selected = 0;
    this.hour = 12;
    this.minute = -1;
    this.button.addEventListener('click', this.onButton);
    this.panel.addEventListener('click', this.onPanel);
    document.addEventListener('pointerdown', this.onOutside);
    calendar.events.on('dayChanged', this.onDay);
    host.append(this.element);
  }

  public get isOpen(): boolean {
    return this.open;
  }

  public set hidden(hidden: boolean) {
    this.element.hidden = hidden;
    if (hidden) this.hide();
  }

  public show(): void {
    this.open = true;
    this.selected = 0;
    this.minute = -1;
    this.render();
    this.button.classList.add('on');
    this.panel.classList.add('open');
  }

  public hide(): void {
    this.open = false;
    this.button.classList.remove('on');
    this.panel.classList.remove('open');
  }

  public close(): boolean {
    if (!this.open) return false;
    this.hide();
    return true;
  }

  public update(hour: number): void {
    this.hour = hour;
    if (!this.open) return;
    const minute = Math.floor((((hour % 24) + 24) % 24) * 60);
    if (minute === this.minute) return;
    this.render();
  }

  public destroy(): void {
    this.calendar.events.off('dayChanged', this.onDay);
    document.removeEventListener('pointerdown', this.onOutside);
    this.element.remove();
  }

  private part(selector: string): HTMLElement {
    return templatePart(this.element, selector, HTMLElement, 'CalendarPopup');
  }

  private render(): void {
    const { calendar } = this;
    const perSeason = CALENDAR.daysPerSeason;
    const season = Math.floor((calendar.day - 1) / perSeason);
    const day = calendar.dayInSeason;
    const minute = Math.floor((((this.hour % 24) + 24) % 24) * 60);
    this.minute = minute;
    const time = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
    this.year.textContent = `Year ${String(calendar.year)}`;
    this.date.textContent = `${TITLE_SCREEN.seasonNames[calendar.season]} · day ${String(day)} of ${String(perSeason)} · ${time}`;
    const entries = this.entries(season, day);
    const entry = entries[Math.min(this.selected, entries.length - 1)] ?? null;
    this.list.replaceChildren(
      ...entries.map((each, index) => this.row(each, index, each === entry)),
    );
    this.note.replaceChildren(
      ...entries.map((each) => {
        const span = document.createElement('span');
        span.textContent = each.note;
        span.classList.toggle('on', each === entry);
        return span;
      }),
    );
    this.drawWheel(season, day, entry);
    this.drawMoons(season, day);
  }

  private entries(season: number, day: number): CalendarEntry[] {
    const { calendar } = this;
    const { daysPerSeason, fullMoonDay, seasons } = CALENDAR;
    const names = TITLE_SCREEN.seasonNames;
    const next = seasons[(season + 1) % seasons.length] ?? 'spring';
    const entries: Omit<CalendarEntry, 'season' | 'day'>[] = [];
    const bloodDays = calendar.daysUntil('bloodMoon');
    if (bloodDays !== null)
      entries.push({
        id: 'blood',
        icon: 'moon',
        color: CALENDAR_POPUP.bloodColor,
        name: 'Blood moon',
        detail: `${names.spring} · day ${String(fullMoonDay)}, odd years`,
        days: bloodDays,
        note: CALENDAR_POPUP.bloodNote,
      });
    const auroraDays = calendar.daysUntil('aurora');
    if (auroraDays !== null)
      entries.push({
        id: 'aurora',
        icon: 'aurora',
        color: CALENDAR_POPUP.auroraColor,
        name: 'Aurora',
        detail: `${names.winter} · day ${String(fullMoonDay)}`,
        days: auroraDays,
        note: CALENDAR_POPUP.auroraNote,
      });
    entries.push({
      id: 'season',
      icon: `season-${next}`,
      color: CALENDAR_POPUP.seasonColors[next],
      name: names[next],
      detail: `${names[next]} · day 1`,
      days: daysPerSeason - day + 1,
      note: CALENDAR_POPUP.seasonNote.replace('{season}', names[next]),
    });
    const daysPerYear = calendar.daysPerYear;
    return entries
      .sort((first, second) => first.days - second.days)
      .map((each) => {
        const index = (calendar.day - 1 + each.days) % daysPerYear;
        return {
          ...each,
          season: Math.floor(index / daysPerSeason),
          day: index % daysPerSeason,
        };
      });
  }

  private row(
    entry: CalendarEntry,
    index: number,
    isSelected: boolean,
  ): HTMLElement {
    const row = clonePart(this.panel, 'event', 'CalendarPopup');
    row.dataset.index = String(index);
    row.classList.toggle('on', isSelected);
    const icon = templatePart(row, 'use', SVGUseElement, 'CalendarPopup');
    setIcon(icon, entry.icon);
    templatePart(row, 'svg', SVGSVGElement, 'CalendarPopup').style.color =
      entry.color;
    templatePart(row, 'b', HTMLElement, 'CalendarPopup').textContent =
      entry.name;
    templatePart(row, 'small', HTMLElement, 'CalendarPopup').textContent =
      entry.detail;
    templatePart(row, 'em', HTMLElement, 'CalendarPopup').textContent =
      CalendarPopup.when(entry.days);
    return row;
  }

  private drawWheel(
    season: number,
    day: number,
    mark: CalendarEntry | null,
  ): void {
    const { daysPerSeason, fullMoonDay, seasons } = CALENDAR;
    const span = 90 / daysPerSeason;
    const marks: SVGElement[] = [];
    seasons.forEach((id, index) => {
      const start = -90 + index * 90;
      const isCurrent = index === season;
      const color = CALENDAR_POPUP.seasonColors[id];
      marks.push(
        svgElement('path', {
          d: CalendarPopup.arc(
            start + CalendarPopup.BAND_GAP,
            start + 90 - CalendarPopup.BAND_GAP,
            CalendarPopup.BAND_RADIUS,
          ),
          class: 'calendar-popup-band',
          stroke: color,
          'stroke-opacity': isCurrent ? 0.95 : 0.32,
          'stroke-width': CalendarPopup.BAND_WIDTH,
        }),
      );
      const [glyphX, glyphY] = CalendarPopup.point(
        start + 45,
        CalendarPopup.BAND_RADIUS,
      );
      const half = CalendarPopup.GLYPH_SIZE / 2;
      marks.push(
        svgElement('use', {
          href: iconHref(`season-${id}`),
          class: isCurrent
            ? 'calendar-popup-glyph current'
            : 'calendar-popup-glyph',
          x: glyphX - half,
          y: glyphY - half,
          width: CalendarPopup.GLYPH_SIZE,
          height: CalendarPopup.GLYPH_SIZE,
        }),
      );
      for (let i = 0; i < daysPerSeason; i++) {
        const [x, y] = CalendarPopup.point(
          start + (i + 0.5) * span,
          CalendarPopup.BEAD_RADIUS,
        );
        const isToday = isCurrent && i === day - 1;
        const isPast = index < season || (isCurrent && i < day - 1);
        if (isToday) {
          marks.push(
            svgElement('circle', {
              cx: x,
              cy: y,
              r: 11,
              class: 'calendar-popup-today-ring',
              stroke: color,
            }),
            svgElement('circle', {
              cx: x,
              cy: y,
              r: 6.5,
              class: 'calendar-popup-today',
            }),
          );
        } else {
          marks.push(
            svgElement('circle', {
              cx: x,
              cy: y,
              r: 5,
              class: isPast
                ? 'calendar-popup-bead past'
                : 'calendar-popup-bead',
            }),
          );
        }
        if (mark?.season === index && mark.day === i && !isToday) {
          marks.push(
            svgElement('circle', {
              cx: x,
              cy: y,
              r: 13,
              class: 'calendar-popup-mark-ring',
            }),
            svgElement('circle', {
              cx: x,
              cy: y,
              r: 5,
              class: 'calendar-popup-mark',
            }),
          );
        }
      }
      const [moonX, moonY] = CalendarPopup.point(
        start + (fullMoonDay - 0.5) * span,
        CalendarPopup.FULL_MOON_RADIUS,
      );
      const special = this.specialColor(index);
      const dot = svgElement('circle', {
        cx: moonX,
        cy: moonY,
        r: special ? 6 : 4,
        class: special
          ? 'calendar-popup-full-moon special'
          : 'calendar-popup-full-moon',
      });
      if (special) {
        dot.style.fill = special;
        dot.style.filter = `drop-shadow(0 0 5px ${special})`;
      }
      marks.push(dot);
    });
    this.marks.replaceChildren(...marks);

    const tonight = this.tonightColor();
    this.tonightLit.style.fill = tonight ?? CALENDAR_POPUP.moonColor;
    this.tonightLit.style.filter = tonight
      ? `drop-shadow(0 0 14px ${tonight})`
      : '';
    const shadow = tonight
      ? 0
      : CalendarPopup.shadowOffset(day) * CalendarPopup.TONIGHT_SHADOW_SCALE;
    this.tonightShadow.setAttribute(
      'cx',
      String(CalendarPopup.CENTRE + shadow),
    );
    this.tonightShadow.classList.toggle('full', shadow === 0);
    this.wheelDay.textContent = `DAY ${String(day)}`;
  }

  private drawMoons(season: number, day: number): void {
    const { daysPerSeason, fullMoonDay } = CALENDAR;
    const moons: HTMLElement[] = [];
    for (let i = 0; i < daysPerSeason; i++) {
      const moon = clonePart(this.panel, 'moon', 'CalendarPopup');
      const isToday = i === day - 1;
      moon.classList.toggle('today', isToday);
      const clipId = `calendar-popup-moon-${String(i)}`;
      templatePart(moon, 'clipPath', SVGClipPathElement, 'CalendarPopup').id =
        clipId;
      templatePart(moon, 'g', SVGGElement, 'CalendarPopup').setAttribute(
        'clip-path',
        `url(#${clipId})`,
      );
      const special = i === fullMoonDay - 1 ? this.specialColor(season) : null;
      templatePart(
        moon,
        '.calendar-popup-moon-lit',
        SVGCircleElement,
        'CalendarPopup',
      ).style.fill = special ?? CALENDAR_POPUP.moonColor;
      const shade = templatePart(
        moon,
        '.calendar-popup-moon-shade',
        SVGCircleElement,
        'CalendarPopup',
      );
      const shadow = CalendarPopup.shadowOffset(i + 1);
      shade.setAttribute('cx', String(shadow));
      shade.classList.toggle('full', shadow === 0);
      templatePart(moon, 'span', HTMLElement, 'CalendarPopup').textContent =
        isToday ? 'Today' : CalendarPopup.phaseName(i + 1);
      moons.push(moon);
    }
    this.moons.replaceChildren(...moons);
  }

  private specialColor(season: number): string | null {
    if (season === 0 && this.calendar.year % 2 === 1)
      return CALENDAR_POPUP.bloodColor;
    if (season === 3) return CALENDAR_POPUP.auroraColor;
    return null;
  }

  private tonightColor(): string | null {
    if (this.calendar.daysUntil('bloodMoon') === 0)
      return CALENDAR_POPUP.bloodColor;
    if (this.calendar.daysUntil('aurora') === 0)
      return CALENDAR_POPUP.auroraColor;
    return null;
  }

  private readonly onButton = (): void => {
    if (this.open) this.hide();
    else this.show();
  };

  private readonly onPanel = (event: MouseEvent): void => {
    if (!(event.target instanceof Element)) return;
    const row = event.target.closest<HTMLElement>('.calendar-popup-event');
    if (row) {
      this.selected = Number(row.dataset.index);
      this.render();
      return;
    }
    if (event.target.closest('.calendar-popup-close')) this.hide();
  };

  private readonly onOutside = (event: PointerEvent): void => {
    if (!this.open || !(event.target instanceof Node)) return;
    if (this.element.contains(event.target)) return;
    this.hide();
  };

  private readonly onDay = (): void => {
    if (this.open) this.render();
  };

  private static shadowOffset(day: number): number {
    const offset = day - CALENDAR.fullMoonDay;
    if (offset === 0) return 0;
    const reach =
      CalendarPopup.SHADOW_FULL -
      (Math.abs(offset) - 1) * CalendarPopup.SHADOW_STEP;
    return -Math.sign(offset) * Math.max(CalendarPopup.SHADOW_MIN, reach);
  }

  private static phaseName(day: number): string {
    const offset = day - CALENDAR.fullMoonDay;
    if (offset < 0) return 'Waxing';
    if (offset > 0) return 'Waning';
    return 'Full';
  }

  private static when(days: number): string {
    if (days === 0) return 'Tonight';
    if (days === 1) return 'Tomorrow';
    return `${String(days)} days`;
  }

  private static point(degrees: number, radius: number): [number, number] {
    const angle = (degrees * Math.PI) / 180;
    return [
      CalendarPopup.CENTRE + radius * Math.cos(angle),
      CalendarPopup.CENTRE + radius * Math.sin(angle),
    ];
  }

  private static arc(from: number, to: number, radius: number): string {
    const [startX, startY] = CalendarPopup.point(from, radius);
    const [endX, endY] = CalendarPopup.point(to, radius);
    return `M${startX.toFixed(1)} ${startY.toFixed(1)}A${String(radius)} ${String(radius)} 0 0 1 ${endX.toFixed(1)} ${endY.toFixed(1)}`;
  }
}
