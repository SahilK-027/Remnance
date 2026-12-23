import * as THREE from 'three';
import type { MountConfig, MountFoot } from '../../../Types/mount';
import LimbReach from '../../Utils/LimbReach';

interface Leg {
  readonly upper: THREE.Object3D;
  readonly middle: THREE.Object3D;
  readonly end: THREE.Object3D; // keeps its angle so the foot rises straight up
  readonly rest: readonly [
    THREE.Quaternion,
    THREE.Quaternion,
    THREE.Quaternion,
  ]; // rotations the clip left
}

export default class MountLegs {
  private static readonly MIN_LIFT = 0.005;

  private readonly maxLift: number;
  private readonly legs: readonly Leg[];
  private readonly reach: LimbReach;
  private readonly target: THREE.Vector3;
  private isBent: boolean;

  public constructor(config: MountConfig, model: THREE.Object3D) {
    const find = (name: string): THREE.Object3D => {
      const bone = model.getObjectByName(name);
      if (!bone) throw new Error(`${config.name} has no bone "${name}"`);
      return bone;
    };
    this.maxLift = config.maxLift;
    this.legs = config.legs.map(({ bones: [upper, middle, end] }) => ({
      upper: find(upper),
      middle: find(middle),
      end: find(end),
      rest: [
        new THREE.Quaternion(),
        new THREE.Quaternion(),
        new THREE.Quaternion(),
      ],
    }));
    this.reach = new LimbReach();
    this.target = new THREE.Vector3();
    this.isBent = false;
  }

  public release(): void {
    if (!this.isBent) return;
    for (const { upper, middle, end, rest } of this.legs) {
      upper.quaternion.copy(rest[0]);
      middle.quaternion.copy(rest[1]);
      end.quaternion.copy(rest[2]);
    }
    this.isBent = false;
  }

  public lift(feet: readonly MountFoot[]): void {
    if (feet.every(({ lift }) => lift < MountLegs.MIN_LIFT)) return;
    for (const [i, leg] of this.legs.entries()) {
      leg.rest[0].copy(leg.upper.quaternion);
      leg.rest[1].copy(leg.middle.quaternion);
      leg.rest[2].copy(leg.end.quaternion);
      const height = Math.min(feet[i]?.lift ?? 0, this.maxLift);
      if (height >= MountLegs.MIN_LIFT) this.raise(leg, height);
    }
    this.isBent = true;
  }

  private raise({ upper, middle, end }: Leg, height: number): void {
    end.updateWorldMatrix(true, false);
    end.getWorldPosition(this.target);
    this.target.y += height;
    this.reach.bend(upper, middle, end, this.target);
  }
}
