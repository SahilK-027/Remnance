import type * as THREE from 'three';
import { TRAVEL } from '../../../Config/travel';
import type {
  TravelEvents,
  TravelMilestone,
  TravelMode,
  TravelSave,
} from '../../../Types/travel';
import EventEmitter from '../../Core/EventEmitter';

export default class TravelTracker {
  private total: number;
  private onFoot: number;
  private swum: number;
  private lastX: number | null; // m, where Inyo stood last frame, null until the first frame
  private lastZ: number; // m

  public readonly events: EventEmitter<TravelEvents>;

  public constructor(save: TravelSave) {
    this.total = save.total;
    this.onFoot = save.onFoot;
    this.swum = save.swum;
    this.lastX = null;
    this.lastZ = 0;
    this.events = new EventEmitter();
  }

  public get saveState(): TravelSave {
    return { total: this.total, onFoot: this.onFoot, swum: this.swum };
  }

  public passed(): TravelMilestone[] {
    return TRAVEL.milestones.filter(
      (milestone) => this.saveState[milestone.field] >= milestone.metres,
    );
  }

  public add(metres: number, mode: TravelMode): void {
    const before = this.saveState;
    this.total += metres;
    if (mode.isSwimming && !mode.isInBoat) this.swum += metres;
    else if (!mode.isInBoat && !mode.isRiding && !mode.isGliding)
      this.onFoot += metres;
    for (const milestone of TRAVEL.milestones) {
      const field = milestone.field;
      if (
        before[field] < milestone.metres &&
        this.saveState[field] >= milestone.metres
      )
        this.events.emit('reached', milestone);
    }
  }

  public update(
    feet: THREE.Vector3,
    mode: TravelMode,
    isPaused: boolean,
  ): void {
    const lastX = this.lastX;
    const step =
      lastX === null ? 0 : Math.hypot(feet.x - lastX, feet.z - this.lastZ);
    this.lastX = feet.x;
    this.lastZ = feet.z;
    if (isPaused || step > TRAVEL.maxStep) return;
    this.add(step, mode);
  }

  public destroy(): void {
    this.events.destroy();
  }
}
