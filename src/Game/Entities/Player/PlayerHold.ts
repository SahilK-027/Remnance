import * as THREE from 'three';
import { TORCH } from '../../../Config/torch';

interface HeldBone {
  readonly bone: THREE.Object3D;
  readonly clip: THREE.Quaternion; // what the mixer left, put back before it runs again
  readonly held: THREE.Quaternion;
  readonly low: THREE.Quaternion;
  readonly share: number;
  readonly steady: number;
  readonly parentRest: THREE.Quaternion; // parent bone under the root, before any clip
}

export default class PlayerHold {
  private readonly bones: readonly HeldBone[];
  private readonly root: THREE.Object3D;
  private readonly target: THREE.Quaternion;
  private readonly level: THREE.Quaternion;
  private isApplied: boolean;

  public raise: number; // 0 arm at rest to 1 torch held up
  public low: number; // 0 held up to 1 carried low

  public constructor(root: THREE.Object3D) {
    this.root = root;
    this.bones = TORCH.hold.map(({ bone: name, held, low, share, steady }) => {
      const bone = root.getObjectByName(name);
      if (!bone) throw new Error(`Inyo bone "${name}" is missing`);
      return {
        bone,
        clip: new THREE.Quaternion(),
        held: new THREE.Quaternion(...held),
        low: new THREE.Quaternion(...low),
        share,
        steady,
        parentRest: PlayerHold.turnUnder(
          root,
          bone.parent,
          new THREE.Quaternion(),
        ),
      };
    });
    this.target = new THREE.Quaternion();
    this.level = new THREE.Quaternion();
    this.isApplied = false;
    this.raise = 0;
    this.low = 0;
  }

  public restore(): void {
    if (!this.isApplied) return;
    this.isApplied = false;
    for (const { bone, clip } of this.bones) bone.quaternion.copy(clip);
  }

  public apply(): void {
    if (this.raise <= 0) return;
    this.isApplied = true;
    for (const one of this.bones) {
      const { bone, clip, held, low, share, steady } = one;
      clip.copy(bone.quaternion);
      this.target.copy(held).slerp(low, this.low);
      if (steady > 0) this.steadyTarget(one);
      bone.quaternion.slerp(this.target, this.raise * share);
    }
  }

  private steadyTarget({ bone, parentRest, steady }: HeldBone): void {
    PlayerHold.turnUnder(this.root, bone.parent, this.level)
      .invert()
      .multiply(parentRest)
      .multiply(this.target);
    this.target.slerp(this.level, steady);
  }

  private static turnUnder(
    root: THREE.Object3D,
    from: THREE.Object3D | null,
    out: THREE.Quaternion,
  ): THREE.Quaternion {
    out.identity();
    for (let node = from; node && node !== root; node = node.parent)
      out.premultiply(node.quaternion);
    return out;
  }
}
