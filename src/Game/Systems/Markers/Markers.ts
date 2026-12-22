import { MARKERS } from '../../../Config/mainMap';
import type {
  MapPoint,
  MarkerPin,
  MarkersEvents,
  MarkersSave,
} from '../../../Types/mainMap';
import EventEmitter from '../../Core/EventEmitter';

export default class Markers {
  private placed: MarkerPin[];
  private food: MapPoint | null; // Mavi's find, only she moves or clears it
  private pinList: readonly MarkerPin[];

  public readonly events: EventEmitter<MarkersEvents>;

  public constructor(save: MarkersSave) {
    this.placed = [...save.pins];
    this.food = null;
    this.pinList = this.placed;
    this.events = new EventEmitter();
  }

  public get pins(): readonly MarkerPin[] {
    return this.pinList;
  }

  public get saveState(): MarkersSave {
    return { pins: this.placed };
  }

  public toggleAt(x: number, z: number): boolean {
    const hit = this.placed.find((pin) => Markers.isNear(pin, x, z));
    if (!hit) return this.place(x, z);
    this.remove(hit);
    return true;
  }

  public remove(pin: MarkerPin): void {
    this.placed = this.placed.filter((kept) => kept !== pin);
    this.refresh();
  }

  public place(x: number, z: number): boolean {
    if (this.placed.length >= MARKERS.max) return false;
    const kind = MARKERS.order.find(
      (free) => !this.placed.some((pin) => pin.kind === free),
    );
    if (!kind) return false;
    const { food } = this;
    const spot = food && Markers.isNear(food, x, z) ? food : { x, z };
    this.placed = [...this.placed, { kind, x: spot.x, z: spot.z }];
    this.refresh();
    return true;
  }

  public setFood(spot: MapPoint | null): void {
    this.food = spot;
    this.refresh();
  }

  public clear(): void {
    this.placed = [];
    this.refresh();
  }

  public destroy(): void {
    this.events.destroy();
  }

  private refresh(): void {
    const { food, placed } = this;
    this.pinList = food
      ? [
          ...placed,
          {
            kind: 'food',
            x: food.x,
            z: food.z,
            tint: placed.find((pin) => pin.x === food.x && pin.z === food.z)
              ?.kind,
          },
        ]
      : placed;
    this.events.emit('changed');
  }

  private static isNear(pin: MapPoint, x: number, z: number): boolean {
    return Math.hypot(pin.x - x, pin.z - z) < MARKERS.pickRadius;
  }
}
