import * as THREE from 'three';
import { ARCHERY } from '../../../Config/archery';
import type { ArrowKind, ArrowPreviewKit } from '../../../Types/archery';
import ArrowTrail from './ArrowTrail';
import WindWisps from './WindWisps';

export default class NockEffect {
  private readonly arrow: THREE.Object3D;
  private readonly kit: ArrowPreviewKit;
  private readonly trail: ArrowTrail;
  private readonly glow: THREE.Sprite;
  private readonly wisps: WindWisps;
  private readonly eye: THREE.Vector3; // the camera in the arrow's own space
  private charge: number; // 0 just nocked, 1 full effect

  public constructor(arrow: THREE.Object3D, kit: ArrowPreviewKit) {
    this.arrow = arrow;
    this.kit = kit;
    this.trail = new ArrowTrail(kit.trails.lightning);
    this.glow = new THREE.Sprite(kit.glows.lightning);
    this.wisps = new WindWisps(
      kit.wisps,
      kit.axis,
      kit.tipDistance / ARCHERY.arrowScale,
    );
    this.eye = new THREE.Vector3();
    this.charge = 0;

    this.setParts();
  }

  public viewFrom(kind: ArrowKind, cameraPosition: THREE.Vector3): void {
    if (this.trail.mesh.visible) this.turnTrail(kind, cameraPosition);
  }

  public update(
    delta: number,
    kind: ArrowKind,
    cameraPosition: THREE.Vector3,
  ): void {
    this.wisps.mesh.visible = kind === 'basic';
    if (!this.arrow.visible || kind === 'basic') {
      this.charge = 0;
      this.trail.mesh.visible = false;
      this.glow.visible = false;
      return;
    }
    const { glow, growTime } = ARCHERY.nockEffect;
    this.charge = Math.min(1, this.charge + delta / growTime);
    this.trail.mesh.material = this.kit.trails[kind];
    this.turnTrail(kind, cameraPosition);
    this.glow.material = this.kit.glows[kind];
    this.glow.scale.setScalar(ARCHERY.glows[kind].size * glow * this.size);
    this.glow.visible = true;
  }

  public destroy(): void {
    this.trail.destroy();
    this.wisps.destroy();
    this.glow.removeFromParent();
  }

  private get size(): number {
    return THREE.MathUtils.lerp(ARCHERY.nockEffect.startSize, 1, this.charge);
  }

  private turnTrail(kind: ArrowKind, cameraPosition: THREE.Vector3): void {
    const { width } = ARCHERY.nockEffect;
    this.arrow.worldToLocal(this.eye.copy(cameraPosition));
    this.trail.update(this.eye, ARCHERY.trails[kind].width * width * this.size);
  }

  private setParts(): void {
    const { axis, tipDistance } = this.kit;
    const tip = axis.clone().multiplyScalar(tipDistance / ARCHERY.arrowScale);
    this.trail.lay(new THREE.Vector3(), tip);
    this.glow.position.copy(tip).multiplyScalar(ARCHERY.glowTipShare);
    this.glow.visible = false;
    this.arrow.add(this.trail.mesh, this.glow, this.wisps.mesh);
  }
}
