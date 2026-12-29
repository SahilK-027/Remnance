import * as THREE from 'three';

interface BonePlace {
  readonly bone: THREE.Object3D;
  readonly position: THREE.Vector3;
  readonly turn: THREE.Quaternion;
}

export default class BonePose {
  private readonly places: readonly BonePlace[];

  public constructor(root: THREE.Object3D) {
    const places: BonePlace[] = [];
    root.traverse((child) => {
      if (!(child instanceof THREE.Bone)) return;
      const bone: THREE.Object3D = child;
      places.push({
        bone,
        position: bone.position.clone(),
        turn: bone.quaternion.clone(),
      });
    });
    this.places = places;
  }

  public save(): void {
    for (const { bone, position, turn } of this.places) {
      position.copy(bone.position);
      turn.copy(bone.quaternion);
    }
  }

  public load(): void {
    for (const { bone, position, turn } of this.places) {
      bone.position.copy(position);
      bone.quaternion.copy(turn);
    }
  }

  public loadTowards(other: BonePose, share: number): void {
    for (const [index, { bone, position, turn }] of this.places.entries()) {
      const to = other.places[index];
      if (!to) continue;
      bone.position.lerpVectors(position, to.position, share);
      bone.quaternion.slerpQuaternions(turn, to.turn, share);
    }
  }
}
