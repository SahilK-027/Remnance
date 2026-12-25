import { MAIN_MAP } from '../../../Config/mainMap';
import { REGIONS } from '../../../Config/regions';
import { TITLE_SCREEN } from '../../../Config/titleScreen';
import type Exploration from '../../Systems/Exploration/Exploration';
import type RegionUnlock from '../../Systems/RegionUnlock/RegionUnlock';
import { clonePart, templatePart } from '../../Utils/template';
import type Calendar from '../../World/Seasons/Calendar';

export default class MapSlate {
  private readonly pips: HTMLElement[];
  private readonly count: HTMLElement;
  private readonly share: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly coords: HTMLElement;
  private readonly regionName: HTMLElement;
  private readonly cursor: HTMLElement;
  private readonly unlock: RegionUnlock;
  private readonly calendar: Calendar;
  private readonly exploration: Exploration;
  private sinceClock: number;
  private sinceCoords: number;

  public constructor(
    root: HTMLElement,
    unlock: RegionUnlock,
    calendar: Calendar,
    exploration: Exploration,
  ) {
    const part = (selector: string): HTMLElement =>
      templatePart(root, selector, HTMLElement, 'MainMap');
    const pipRow = part('.main-map-pips');
    this.pips = REGIONS.names.map((name) => {
      const pip = clonePart(root, 'pip', 'MainMap');
      pip.title = name;
      pipRow.append(pip);
      return pip;
    });
    this.count = part('.main-map-count');
    this.share = part('.main-map-share');
    this.clock = part('.main-map-clock');
    this.coords = part('.main-map-coords');
    this.regionName = part('.main-map-region-name');
    this.cursor = part('.main-map-cursor');
    this.unlock = unlock;
    this.calendar = calendar;
    this.exploration = exploration;
    this.sinceClock = Number.POSITIVE_INFINITY;
    this.sinceCoords = Number.POSITIVE_INFINITY;
  }

  public refresh(): void {
    this.sinceClock = Number.POSITIVE_INFINITY;
    this.sinceCoords = Number.POSITIVE_INFINITY;
  }

  public moveCursor(x: number, y: number, isOverButton: boolean): void {
    this.cursor.style.transform = `translate(${String(x)}px, ${String(y)}px)`;
    this.cursor.classList.toggle('on', !isOverButton);
  }

  public update(
    delta: number,
    hour: number,
    position: { readonly x: number; readonly y: number; readonly z: number },
    region: number,
  ): void {
    this.sinceCoords += delta;
    this.sinceClock += delta;
    if (this.sinceCoords >= MAIN_MAP.slateInterval) {
      this.sinceCoords = 0;
      this.showPlace(position, region);
    }
    if (this.sinceClock >= MAIN_MAP.statsInterval) {
      this.sinceClock = 0;
      this.showClock(hour);
    }
  }

  private showPlace(
    position: { readonly x: number; readonly y: number; readonly z: number },
    region: number,
  ): void {
    const unlock = this.unlock;
    this.pips.forEach((pip, index) => {
      pip.classList.toggle('on', unlock.isUnlocked(index));
    });
    const open = unlock.unlocked.length;
    const total = unlock.sequence.length;
    this.count.textContent = `Regions ${String(open)} / ${String(total)}`;
    this.coords.textContent = `${String(Math.round(position.x))}, ${String(Math.round(position.z))}, ${String(Math.max(0, Math.round(position.y))).padStart(4, '0')}`;
    this.regionName.textContent = unlock.isUnlocked(region)
      ? `${REGIONS.names[region] ?? ''} Region`
      : 'Locked region';
  }

  private showClock(hour: number): void {
    this.share.textContent = `Island ${String(this.exploration.percent)}% explored`;
    const hours = Math.floor(hour);
    const minutes = Math.floor((hour - hours) * 60);
    const { season, dayInSeason } = this.calendar;
    this.clock.textContent = `${String(hours)}:${String(minutes).padStart(2, '0')} · ${TITLE_SCREEN.seasonNames[season]}, day ${String(dayInSeason)}`;
  }
}
