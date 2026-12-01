import * as THREE from 'three';
import { CALENDAR } from '../../../Config/calendar';
import { DAY_NIGHT } from '../../../Config/dayNight';
import { SEASONS } from '../../../Config/seasons';
import type { DayPhase } from '../../../Types/dayNight';
import type {
  GrassPaint,
  Season,
  SeasonEvents,
  SeasonLook,
} from '../../../Types/seasons';
import EventEmitter from '../../Core/EventEmitter';
import type Calendar from './Calendar';

interface LookNode {
  [key: string]: LookValue;
}
type LookValue = number | boolean | LookNode;

export default class Seasons {
  private static readonly PHASES: readonly DayPhase[] = [
    'night',
    'dawn',
    'day',
    'dusk',
  ];

  private readonly calendar: Calendar;
  private readonly looks: Readonly<Record<Season, SeasonLook>>;
  private readonly blended: SeasonLook; // written in place while a transition runs
  private readonly colorFrom: THREE.Color;
  private readonly colorTo: THREE.Color;
  private readonly paintTarget: THREE.Color;
  private readonly paintShift: THREE.Color;
  private readonly paint: { darkColor: number; lightColor: number };
  private dirty: boolean;
  private lastDay: number;
  private lastPhase: DayPhase | null;
  private wasInTransition: boolean;

  public readonly events: EventEmitter<SeasonEvents>;
  public current: SeasonLook;
  public inTransition: boolean;
  public progress: number; // 0 to 1 through tonight's transition, 0 outside it

  public constructor(calendar: Calendar) {
    this.calendar = calendar;
    this.events = new EventEmitter();
    this.looks = {
      spring: Seasons.resolve('spring'),
      rain: Seasons.resolve('rain'),
      autumn: Seasons.resolve('autumn'),
      winter: Seasons.resolve('winter'),
    };
    this.blended = Seasons.resolve('spring');
    this.current = this.looks[calendar.season];
    this.colorFrom = new THREE.Color();
    this.colorTo = new THREE.Color();
    this.paintTarget = new THREE.Color();
    this.paintShift = new THREE.Color();
    this.paint = { darkColor: 0, lightColor: 0 };
    this.dirty = true;
    this.lastDay = 0;
    this.lastPhase = null;
    this.wasInTransition = false;
    this.inTransition = false;
    this.progress = 0;

    this.calendar.events.on('dayChanged', this.onDayChanged);
  }

  public get season(): Season {
    return this.calendar.season;
  }

  public get previousSeason(): Season {
    return Seasons.offset(this.calendar.season, -1);
  }

  public get nextSeason(): Season {
    return Seasons.offset(this.calendar.season, 1);
  }

  public get blendFrom(): Season {
    return this.inTransition ? this.previousSeason : this.season;
  }

  public get blendTo(): Season {
    return this.inTransition ? this.season : this.nextSeason;
  }

  public groundPaint(look: SeasonLook): GrassPaint {
    const { grass, terrain } = look;
    const paint = this.paint;
    paint.darkColor = terrain.paintDarkColor;
    paint.lightColor = terrain.paintLightColor;
    if (grass.groundMatch <= 0) return paint;
    const dark = this.colorFrom.setHex(terrain.paintDarkColor);
    const light = this.colorTo.setHex(terrain.paintLightColor);
    const shift = this.paintShift
      .setHex(grass.darkColor)
      .lerp(this.paintTarget.setHex(grass.lightColor), SEASONS.groundMatchTone)
      .sub(this.paintTarget.copy(dark).add(light).multiplyScalar(0.5))
      .multiplyScalar(grass.groundMatch);
    paint.darkColor = Seasons.shifted(dark, shift).getHex();
    paint.lightColor = Seasons.shifted(light, shift).getHex();
    return paint;
  }

  public invalidate(): void {
    this.dirty = true;
  }

  public update(hour: number, phase: DayPhase): void {
    const day = this.calendar.dayInSeason;
    this.inTransition = day === 1 && hour < DAY_NIGHT.dawnStart;
    this.progress = this.inTransition
      ? Math.min(1, hour / DAY_NIGHT.dawnStart)
      : 0;
    if (
      !this.dirty &&
      !this.inTransition &&
      day === this.lastDay &&
      phase === this.lastPhase
    ) {
      return;
    }
    const wasDirty = this.dirty;
    this.dirty = false;
    this.lastDay = day;
    this.lastPhase = phase;
    this.updateTransition(wasDirty);
  }

  public destroy(): void {
    this.calendar.events.off('dayChanged', this.onDayChanged);
    this.events.destroy();
  }

  private readonly onDayChanged = (): void => {
    this.dirty = true;
  };

  private updateTransition(wasDirty: boolean): void {
    const season = this.season;
    if (this.inTransition) {
      const from = this.previousSeason;
      if (!this.wasInTransition) {
        this.wasInTransition = true;
        this.events.emit('transitionStart', { from, to: season });
      }
      this.apply(from, season, this.progress, wasDirty);
      return;
    }
    if (this.wasInTransition) {
      this.wasInTransition = false;
      this.events.emit('transitionComplete', { season });
    }
    this.apply(season, season, 1, wasDirty);
  }

  private apply(
    from: Season,
    to: Season,
    progress: number,
    wasDirty: boolean,
  ): void {
    const look = this.looks[from];
    if (from === to) {
      if (this.current === look && !wasDirty) return;
      this.current = look;
    } else {
      this.blend(
        this.blended,
        look,
        this.looks[to],
        THREE.MathUtils.smoothstep(progress, 0, 1),
      );
      this.current = this.blended;
    }
    this.events.emit('lookChanged', this.current);
  }

  private blend(
    target: LookNode,
    from: LookNode,
    to: LookNode,
    amount: number,
  ): void {
    for (const key of Object.keys(from)) {
      const start = from[key];
      const end = to[key];
      if (start === undefined || end === undefined) continue;
      if (typeof start === 'object' && typeof end === 'object') {
        this.blend(target[key] as LookNode, start, end, amount);
      } else if (typeof start === 'number' && typeof end === 'number') {
        target[key] = key.endsWith('Color')
          ? this.colorFrom
              .setHex(start)
              .lerp(this.colorTo.setHex(end), amount)
              .getHex()
          : THREE.MathUtils.lerp(start, end, amount);
      } else {
        target[key] = amount < 0.5 ? start : end;
      }
    }
  }

  private static shifted(color: THREE.Color, shift: THREE.Color): THREE.Color {
    const { clamp } = THREE.MathUtils;
    color.r = clamp(color.r + shift.r, 0, 1);
    color.g = clamp(color.g + shift.g, 0, 1);
    color.b = clamp(color.b + shift.b, 0, 1);
    return color;
  }

  private static resolve(season: Season): SeasonLook {
    const config = SEASONS.looks[season];
    const look = structuredClone(config) as unknown as SeasonLook;
    for (const phase of Seasons.PHASES) {
      look.dayNight[phase] = {
        ...DAY_NIGHT.presets[phase],
        ...config.dayNight[phase],
      };
    }
    return look;
  }

  private static offset(season: Season, step: number): Season {
    const order = CALENDAR.seasons;
    const index = order.indexOf(season);
    const count = order.length;
    return order[(((index + step) % count) + count) % count] ?? 'spring';
  }
}
