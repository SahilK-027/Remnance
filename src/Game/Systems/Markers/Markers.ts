import { MARKERS } from '../../../Config/mainMap';
import type {
  MarkerPin,
  MarkersEvents,
  MarkersSave,
} from '../../../Types/mainMap';
import EventEmitter from '../../Core/EventEmitter';

export default class Markers {
  private pinList: MarkerPin[];

  public readonly events: EventEmitter<MarkersEvents>;

  public constructor(save: MarkersSave) {
    this.pinList = [...save.pins];
    this.events = new EventEmitter();
  }

  public get pins(): readonly MarkerPin[] {
    return this.pinList;
  }

  public get saveState(): MarkersSave {
    return { pins: this.pinList.filter((pin) => pin.kind !== 'food') };
  }

  public toggleAt(x: number, z: number): void {
    const hit = this.pinList.find(
      (pin) => Math.hypot(pin.x - x, pin.z - z) < MARKERS.pickRadius,
    );
    if (hit) this.remove(hit);
    else this.place(x, z);
  }

  public remove(pin: MarkerPin): void {
    this.pinList = this.pinList.filter((kept) => kept !== pin);
    this.events.emit('changed');
  }

  public place(x: number, z: number): boolean {
    const placed = this.pinList.filter((pin) => pin.kind !== 'food');
    if (placed.length >= MARKERS.max) return false;
    const kind = MARKERS.order.find(
      (free) => !placed.some((pin) => pin.kind === free),
    );
    if (!kind) return false;
    this.pinList.push({ kind, x, z });
    this.events.emit('changed');
    return true;
  }

  public setFood(
    spot: { readonly x: number; readonly z: number } | null,
  ): void {
    this.pinList = this.pinList.filter((pin) => pin.kind !== 'food');
    if (spot) this.pinList.push({ kind: 'food', x: spot.x, z: spot.z });
    this.events.emit('changed');
  }

  public clear(): void {
    this.pinList = [];
    this.events.emit('changed');
  }

  public destroy(): void {
    this.events.destroy();
  }
}
