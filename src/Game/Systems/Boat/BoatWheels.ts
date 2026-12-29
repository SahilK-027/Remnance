import * as THREE from 'three';
import { BOAT } from '../../../Config/boat';
import type { BoatWheel } from '../../../Types/boat';

export default class BoatWheels {
  private static readonly NAMES = ['Port', 'Starboard'] as const;
  private static readonly STILL = 0.02;

  public readonly all: readonly BoatWheel[]; // left, then right

  public constructor(boat: THREE.Object3D) {
    this.all = BoatWheels.NAMES.map((name) => BoatWheels.find(boat, name)).sort(
      (first, second) => second.side - first.side,
    );
  }

  public place(): void {
    for (const { node, place } of this.all) node.getWorldPosition(place);
  }

  public update(
    delta: number,
    speed: number,
    push: number,
    spin: number,
  ): void {
    const { slip, pushSpin, turnSpin, rate } = BOAT.wheels;
    const ease = Math.min(1, delta * rate);
    for (const wheel of this.all) {
      const rim = speed * slip + push * pushSpin - spin * wheel.side * turnSpin;
      wheel.rate += (rim / wheel.radius - wheel.rate) * ease;
      if (push === 0 && Math.abs(wheel.rate) < BoatWheels.STILL) wheel.rate = 0;
      wheel.turn += wheel.rate * delta;
      wheel.node.rotation.z = wheel.turn;
    }
  }

  private static find(
    boat: THREE.Object3D,
    name: (typeof BoatWheels.NAMES)[number],
  ): BoatWheel {
    const node = boat.getObjectByName(name);
    if (!node) throw new Error(`The boat has no wheel "${name}"`);
    const place = node.getWorldPosition(new THREE.Vector3());
    const side = boat.worldToLocal(place.clone()).x < 0 ? -1 : 1;
    const radius = BOAT.wheels.radius * BOAT.scale;
    return { node, side, radius, place, turn: 0, rate: 0 };
  }
}
