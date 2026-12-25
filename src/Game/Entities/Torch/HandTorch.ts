import * as THREE from 'three';
import { TORCH } from '../../../Config/torch';
import type { HandTorchSetup, TorchBearer } from '../../../Types/torch';
import { disposeModel } from '../../Utils/disposeModel';
import TorchFlame from './TorchFlame';

export default class HandTorch {
  private static readonly WHITE = new THREE.Color(0xffffff);

  private readonly bearer: TorchBearer;
  private readonly cloth: THREE.MeshLambertMaterial;
  private readonly charred: THREE.Color;
  private readonly flameSpot: THREE.Object3D;
  private readonly flame: TorchFlame;
  private readonly spot: THREE.Vector3;
  private raise: number;
  private low: number;
  private fullSize: number; // root scale that undoes the bone's own

  public readonly root: THREE.Object3D;

  public constructor({ scene, model, bearer }: HandTorchSetup) {
    this.bearer = bearer;
    this.root = model.scene;
    this.root.name = 'HandTorch';
    this.cloth = new THREE.MeshLambertMaterial();
    this.charred = new THREE.Color(TORCH.cloth.char);
    this.flameSpot = this.root.getObjectByName('torch_flame') ?? this.root;
    this.flame = new TorchFlame(scene);
    this.spot = new THREE.Vector3();
    this.raise = 0;
    this.low = 0;
    this.fullSize = 1;
    this.setModel();
    this.seat();
    this.root.visible = false;
  }

  public get isHandBusy(): boolean {
    const { bearer } = this;
    return (
      bearer.isBowOut ||
      bearer.isSwordOut ||
      bearer.isSwimming ||
      bearer.isInBoat ||
      bearer.isGliding ||
      bearer.isCollapsed
    );
  }

  public update(delta: number, isOut: boolean, wetness: number): void {
    const { bearer, flame } = this;
    const isHeld = isOut && !this.isHandBusy;
    this.raise = THREE.MathUtils.damp(
      this.raise,
      isHeld ? 1 : 0,
      isHeld ? TORCH.raiseRate : TORCH.stowRate,
      delta,
    );
    if (this.raise < TORCH.shown && !isHeld) this.raise = 0;
    const isLow = TORCH.lowClips.some((clip) => clip === bearer.clipName);
    this.low = THREE.MathUtils.damp(
      this.low,
      isLow ? 1 : 0,
      TORCH.lowRate,
      delta,
    );
    bearer.holdTorch(this.raise, this.low);
    this.root.visible = this.raise > TORCH.shown;
    this.root.scale.setScalar(
      this.fullSize *
        Math.max(
          THREE.MathUtils.smoothstep(this.raise, 0, TORCH.growBy),
          TORCH.shown,
        ),
    );
    this.flameSpot.getWorldPosition(this.spot);
    flame.update(
      delta,
      this.spot,
      isHeld && this.raise > TORCH.lightAt,
      wetness,
    );
    this.cloth.emissiveIntensity =
      TORCH.cloth.strength *
      flame.glow *
      flame.flicker *
      THREE.MathUtils.lerp(1, TORCH.rain.cloth, wetness);
    this.cloth.color.lerpColors(HandTorch.WHITE, this.charred, flame.glow);
  }

  public destroy(): void {
    this.flame.destroy();
    this.root.removeFromParent();
    disposeModel(this.root);
  }

  private seat(): void {
    const { position, quaternion } = TORCH.grip;
    const hand = this.bearer.bone(TORCH.grip.bone);
    hand.updateWorldMatrix(true, false);
    this.fullSize = 1 / (hand.getWorldScale(this.spot).x || 1);
    this.root.position.set(...position).multiplyScalar(this.fullSize);
    this.root.quaternion.set(...quaternion);
    this.root.scale.setScalar(this.fullSize);
    hand.add(this.root);
  }

  private setModel(): void {
    this.root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child as THREE.Mesh;
      const own = mesh.material;
      const map = own instanceof THREE.MeshStandardMaterial ? own.map : null;
      if (mesh.name.includes('head')) {
        this.cloth.map = map;
        this.cloth.emissiveMap = map;
        this.cloth.emissive.setHex(TORCH.cloth.ember);
        this.cloth.emissiveIntensity = 0;
        mesh.material = this.cloth;
      } else mesh.material = new THREE.MeshLambertMaterial({ map });
      if (own instanceof THREE.Material) own.dispose();
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
  }
}
