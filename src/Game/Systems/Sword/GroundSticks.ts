import * as THREE from 'three';
import { STICK } from '../../../Config/stick';
import type { GlintSource, ItemSpot } from '../../../Types/pickups';
import type { GroundSticksSetup, StickSpot } from '../../../Types/stick';
import type { SnowLift } from '../../../Types/trails';
import type HeightField from '../../World/Terrain/HeightField';

interface LyingStick {
  readonly spot: StickSpot;
  readonly model: THREE.Object3D;
  readonly bareY: number; // without snow
}

export default class GroundSticks implements GlintSource {
  private static readonly SLOPE_STEP = 0.4;

  private readonly snowLift: SnowLift;
  private readonly glint: THREE.Vector3;
  private readonly sticks: readonly LyingStick[];

  public readonly group: THREE.Group;

  public constructor({
    scene,
    heightField,
    model,
    snowLift,
  }: GroundSticksSetup) {
    this.snowLift = snowLift;
    this.glint = new THREE.Vector3();
    this.group = new THREE.Group();
    this.sticks = STICK.ground.spots.map((spot) => {
      const stick = GroundSticks.lay(model, spot, heightField);
      this.group.add(stick);
      return { spot, model: stick, bareY: stick.position.y };
    });
    scene.add(this.group);
  }

  public hide(taken: ReadonlySet<string>): void {
    for (const stick of this.group.children)
      stick.visible = !taken.has(stick.name);
  }

  public inReach(feet: THREE.Vector3): string | null {
    const { reach } = STICK.ground;
    const stick = this.group.children.find(
      ({ visible, position }) => visible && position.distanceTo(feet) < reach,
    );
    return stick?.name ?? null;
  }

  public nearestItem(feet: THREE.Vector3, within: number): ItemSpot | null {
    let nearest: THREE.Object3D | null = null;
    let nearestDistance = within;
    for (const stick of this.group.children) {
      const distance = stick.position.distanceTo(feet);
      if (!stick.visible || distance > nearestDistance) continue;
      nearest = stick;
      nearestDistance = distance;
    }
    if (!nearest) return null;
    const { x, y, z } = nearest.localToWorld(
      this.glint.set(0, STICK.ground.length / 2, 0),
    );
    return { kind: 'stick', id: nearest.name, x, y, z };
  }

  public nearestOpen(
    { x, z }: THREE.Vector3,
    isOpen: (region: number) => boolean,
  ): THREE.Vector3 | null {
    let nearest: THREE.Object3D | null = null;
    let least = Infinity;
    for (const { id, region, x: spotX, z: spotZ } of STICK.ground.spots) {
      const stick = this.group.getObjectByName(id);
      const distance = Math.hypot(spotX - x, spotZ - z);
      if (!stick?.visible || !isOpen(region) || distance >= least) continue;
      nearest = stick;
      least = distance;
    }
    return (
      nearest?.localToWorld(new THREE.Vector3(0, STICK.ground.length / 2, 0)) ??
      null
    );
  }

  public forEachGlint(visit: (x: number, y: number, z: number) => void): void {
    const { length, glintsAlong } = STICK.ground;
    for (const stick of this.group.children) {
      if (!stick.visible) continue;
      for (const share of glintsAlong) {
        const { x, y, z } = stick.localToWorld(
          this.glint.set(0, length * share, 0),
        );
        visit(x, y, z);
      }
    }
  }

  public update(): void {
    for (const { spot, model, bareY } of this.sticks)
      model.position.y = bareY + this.snowLift(spot.x, spot.z);
  }

  public destroy(): void {
    this.group.removeFromParent();
    this.group.clear();
  }

  private static lay(
    model: THREE.Object3D,
    { id, x, z, yaw }: StickSpot,
    heightField: HeightField,
  ): THREE.Object3D {
    const { scale, length, lift } = STICK.ground;
    const step = GroundSticks.SLOPE_STEP;
    const slope = { x: 0, z: 0 };
    heightField.getGradient(x, z, step, slope);
    const up = new THREE.Vector3(-slope.x, step * 2, -slope.z).normalize();
    const along = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
      .projectOnPlane(up)
      .normalize();
    const side = new THREE.Vector3().crossVectors(along, up);
    const stick = model.clone(true);
    stick.name = id;
    stick.visible = true;
    stick.scale.setScalar(scale);
    stick.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(side, along, up),
    );
    stick.position
      .set(x, heightField.getHeight(x, z), z)
      .addScaledVector(up, lift)
      .addScaledVector(along, (-length * scale) / 2);
    stick.traverse((child) => {
      child.frustumCulled = true;
    });
    return stick;
  }
}
