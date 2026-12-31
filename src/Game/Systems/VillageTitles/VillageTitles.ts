import { REGION_CARD } from '../../../Config/hud';
import { VILLAGES } from '../../../Config/villages';
import type {
  VillageId,
  VillageSave,
  VillageSite,
  VillageTitlesEvents,
} from '../../../Types/villages';
import EventEmitter from '../../Core/EventEmitter';
import { nearestVillage } from '../../Utils/nearestVillage';

export default class VillageTitles {
  private readonly seen: Set<VillageId>;
  private announced: VillageId | null; // the village of the last title, until she is well away from it
  private settled: number; // time in a village not announced yet
  private isInsideValue: boolean;

  public readonly events: EventEmitter<VillageTitlesEvents>;

  public constructor(save: Pick<VillageSave, 'seen'>) {
    this.seen = new Set(save.seen);
    this.announced = null;
    this.settled = 0;
    this.isInsideValue = false;
    this.events = new EventEmitter();
  }

  public get saveState(): Pick<VillageSave, 'seen'> {
    return { seen: [...this.seen] };
  }

  public get isInside(): boolean {
    return this.isInsideValue;
  }

  public hasSeen(id: VillageId): boolean {
    return this.seen.has(id);
  }

  public update(
    delta: number,
    at: { readonly x: number; readonly z: number } | null,
    isBlocked: boolean,
  ): void {
    if (!at) {
      this.settled = 0;
      this.isInsideValue = false;
      return;
    }
    const { within, leaveAt } = VILLAGES.title;
    if (!nearestVillage(at.x, at.z, leaveAt)) this.announced = null;
    const village = nearestVillage(at.x, at.z, within);
    this.isInsideValue = village !== null;
    if (!village || village.id === this.announced) {
      this.settled = 0;
      return;
    }
    this.settled += delta;
    if (this.settled < REGION_CARD.settle || isBlocked) return;
    this.arrive(village);
  }

  public destroy(): void {
    this.events.destroy();
  }

  private arrive(village: VillageSite): void {
    const isFirst = !this.seen.has(village.id);
    this.settled = 0;
    this.announced = village.id;
    this.seen.add(village.id);
    this.events.emit('arrived', { village, isFirst });
  }
}
