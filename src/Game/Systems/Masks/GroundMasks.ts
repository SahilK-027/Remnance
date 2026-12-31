import * as THREE from 'three';
import { MASKS } from '../../../Config/masks';
import { SHRINE_HALL } from '../../../Config/shrines';
import type {
  GroundMasksSetup,
  MaskId,
  MaskInfo,
  MaskShapes,
} from '../../../Types/masks';
import type { GlintSource, ItemSpot } from '../../../Types/pickups';
import type { SnowLift } from '../../../Types/trails';
import type HeightField from '../../World/Terrain/HeightField';
import { maskMaterial, readMasks } from './readMasks';

interface LyingMask {
  readonly info: MaskInfo;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  readonly point: THREE.Vector3; // in the world, kept up to date by update
  readonly bareY: number; // without snow
}

export default class GroundMasks implements GlintSource {
  private static readonly SLOPE_STEP = 0.4;

  private readonly heightField: HeightField;
  private readonly snowLift: SnowLift;
  private readonly masks: readonly LyingMask[];

  public readonly shapes: MaskShapes;
  public readonly group: THREE.Group;

  public constructor({
    scene,
    heightField,
    model,
    snowLift,
  }: GroundMasksSetup) {
    this.heightField = heightField;
    this.snowLift = snowLift;
    this.shapes = readMasks(model);
    this.group = new THREE.Group();
    this.group.name = 'Masks';
    this.masks = MASKS.list.map((info) => this.lay(info));
    scene.add(this.group);
  }

  public hide(found: ReadonlySet<MaskId>): void {
    for (const { info, mesh } of this.masks) mesh.visible = !found.has(info.id);
  }

  public inReach(feet: THREE.Vector3): MaskInfo | null {
    return this.nearest(feet, MASKS.reach)?.info ?? null;
  }

  public nearestItem(feet: THREE.Vector3, within: number): ItemSpot | null {
    const mask = this.nearest(feet, within);
    if (!mask) return null;
    const { x, y, z } = mask.point;
    return { kind: 'mask', id: mask.info.id, x, y, z };
  }

  public forEachGlint(visit: (x: number, y: number, z: number) => void): void {
    for (const { mesh, point } of this.masks)
      if (mesh.visible && mesh.parent) visit(point.x, point.y, point.z);
  }

  public standBy(id: MaskId): THREE.Vector3 | null {
    const spot = MASKS.list.find((info) => info.id === id)?.spot;
    if (!spot) return null;
    const { place, x, y, z } = spot;
    const { standAway } = MASKS;
    if (place === 'floor') return new THREE.Vector3(x, y, z + standAway);
    if (place === 'hall') {
      const [originX, originY, originZ] = SHRINE_HALL.origin;
      return new THREE.Vector3(
        originX + x,
        originY + y,
        originZ + z + standAway,
      );
    }
    const height = this.heightField.getHeight(x, z + standAway);
    return new THREE.Vector3(x, height, z + standAway);
  }

  public enterHall(region: number, hall: THREE.Object3D): void {
    for (const { info, mesh } of this.masks)
      if (info.spot.place === 'hall' && info.region === region) hall.add(mesh);
    this.locate();
  }

  public leaveHall(): void {
    for (const { info, mesh } of this.masks)
      if (info.spot.place === 'hall') mesh.removeFromParent();
  }

  public update(): void {
    let hasMoved = false;
    for (const { info, mesh, bareY } of this.masks) {
      if (info.spot.place !== 'ground') continue;
      const y = bareY + this.snowLift(info.spot.x, info.spot.z);
      hasMoved ||= mesh.position.y !== y;
      mesh.position.y = y;
    }
    if (hasMoved) this.locate();
  }

  public destroy(): void {
    this.leaveHall();
    this.group.removeFromParent();
    for (const { mesh } of this.masks) mesh.material.dispose();
  }

  private locate(): void {
    for (const { mesh, point } of this.masks) {
      if (!mesh.parent) continue;
      mesh.updateWorldMatrix(true, false);
      mesh.localToWorld(GroundMasks.middle(mesh.geometry, point));
    }
  }

  private nearest(feet: THREE.Vector3, within: number): LyingMask | null {
    let nearest: LyingMask | null = null;
    let least = within;
    for (const mask of this.masks) {
      const distance = mask.point.distanceTo(feet);
      if (!mask.mesh.visible || !mask.mesh.parent || distance > least) continue;
      nearest = mask;
      least = distance;
    }
    return nearest;
  }

  private lay(info: MaskInfo): LyingMask {
    const { heightField } = this;
    const { place, x, z, y, yaw } = info.spot;
    const shape = this.shapes.get(info.id);
    if (!shape) throw new Error(`Mask ${info.id} has no model`);
    const { geometry } = shape;
    const mesh = new THREE.Mesh(geometry, maskMaterial(shape));
    const isOnLand = place === 'ground';
    const up = new THREE.Vector3(0, 1, 0);
    if (isOnLand) {
      const step = GroundMasks.SLOPE_STEP;
      const slope = { x: 0, z: 0 };
      heightField.getGradient(x, z, step, slope);
      up.set(-slope.x, step * 2, -slope.z).normalize();
    }
    const top = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
      .projectOnPlane(up)
      .normalize();
    const side = new THREE.Vector3().crossVectors(top, up);
    mesh.name = info.id;
    mesh.scale.setScalar(MASKS.scale);
    mesh.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(side, top, up),
    );
    const point = GroundMasks.middle(geometry, new THREE.Vector3());
    point.z = geometry.boundingBox?.min.z ?? 0;
    mesh.position
      .set(x, isOnLand ? heightField.getHeight(x, z) : y, z)
      .addScaledVector(up, -MASKS.press)
      .sub(point.multiplyScalar(MASKS.scale).applyQuaternion(mesh.quaternion));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (place !== 'hall') this.group.add(mesh);
    mesh.updateWorldMatrix(true, false);
    mesh.localToWorld(GroundMasks.middle(geometry, point));
    return { info, mesh, point, bareY: mesh.position.y };
  }

  private static middle(
    geometry: THREE.BufferGeometry,
    out: THREE.Vector3,
  ): THREE.Vector3 {
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    return geometry.boundingBox?.getCenter(out) ?? out.set(0, 0, 0);
  }
}
