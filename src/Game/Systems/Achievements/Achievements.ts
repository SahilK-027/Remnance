import { ACHIEVEMENTS } from '../../../Config/achievements';
import { CALENDAR } from '../../../Config/calendar';
import type {
  AchievementsEvents,
  AchievementsSave,
  WitnessedEvent,
  WitnessOutfit,
} from '../../../Types/achievements';
import type { Season } from '../../../Types/seasons';
import EventEmitter from '../../Core/EventEmitter';
import type Calendar from '../../World/Seasons/Calendar';

interface Watch {
  readonly entry: WitnessOutfit;
  active: number; // s the event has run this time
  watched: number; // s of it seen outside a shrine
}

export default class Achievements {
  private readonly calendar: Calendar;
  private readonly sky: Readonly<Record<WitnessedEvent, { active: boolean }>>;
  private readonly watches: Watch[];
  private season: Season | null;
  private days: number;
  private sincePoll: number; // s

  public readonly events: EventEmitter<AchievementsEvents>;

  public constructor(
    calendar: Calendar,
    sky: Readonly<Record<WitnessedEvent, { active: boolean }>>,
    save: AchievementsSave | null,
  ) {
    this.calendar = calendar;
    this.sky = sky;
    this.watches = ACHIEVEMENTS.witness.map((entry) => ({
      entry,
      active: 0,
      watched: 0,
    }));
    this.season =
      save?.season ?? (calendar.dayInSeason === 1 ? calendar.season : null);
    this.days = save?.days ?? 0;
    this.sincePoll = 0;
    this.events = new EventEmitter();
    calendar.events.on('dayChanged', this.onDay);
    calendar.events.on('seasonChanged', this.onSeason);
  }

  public get saveState(): AchievementsSave {
    return { season: this.season, days: this.days };
  }

  public update(delta: number, isOutside: boolean): void {
    this.sincePoll += delta;
    if (this.sincePoll < ACHIEVEMENTS.poll) return;
    const step = this.sincePoll;
    this.sincePoll = 0;
    for (const watch of this.watches) {
      if (this.sky[watch.entry.event].active) {
        watch.active += step;
        if (isOutside) watch.watched += step;
        continue;
      }
      if (watch.active === 0) continue;
      if (watch.watched >= watch.active * ACHIEVEMENTS.witnessShare) {
        this.events.emit('earned', {
          outfit: watch.entry.outfit,
          reason: watch.entry.reason,
        });
      }
      watch.active = 0;
      watch.watched = 0;
    }
  }

  public destroy(): void {
    this.calendar.events.off('dayChanged', this.onDay);
    this.calendar.events.off('seasonChanged', this.onSeason);
    this.events.destroy();
  }

  private readonly onDay = (): void => {
    this.days++;
  };

  private readonly onSeason = ({
    from,
    to,
  }: {
    readonly from: Season;
    readonly to: Season;
  }): void => {
    if (this.season === from && this.days >= CALENDAR.daysPerSeason - 1) {
      this.events.emit('earned', {
        outfit: ACHIEVEMENTS.seasonOutfits[from],
        reason: ACHIEVEMENTS.seasonReason.replace(
          '{season}',
          ACHIEVEMENTS.seasonNames[from],
        ),
      });
    }
    this.season = to;
    this.days = 0;
  };
}
