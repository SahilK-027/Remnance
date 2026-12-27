import * as THREE from 'three';
import { CAMERA } from '../../../Config/camera';
import { WATER } from '../../../Config/water';
import type { FlightObstacle } from '../../../Types/pets';
import type HeightField from '../../World/Terrain/HeightField';

export default class FlightBounds {
  private static readonly AROUND = 0.8; // m of extra room when passing the camera
  private static readonly VIEW_SIDE = 0.5; // how far off the middle of the view a bird may fly, per metre of depth
  private static readonly VIEW_ABOVE = 0.3;
  private static readonly VIEW_BELOW = 0.3;
  private static readonly SEEN_SIDE = 1.2; // a little wider than the screen, per metre of depth
  private static readonly SEEN_UP = 0.7;
  private static readonly ENTRY = 5; // m to the side of the camera where a returning bird appears
  private static readonly SHIFT = 9; // m/s, the fastest a bird is moved out of the way
  private static readonly GROUND_GAP = 0.2;

  private readonly heightField: HeightField;
  private readonly clearance: number;
  private readonly cameraClearance: number;
  private obstacles: readonly FlightObstacle[];
  private readonly route: THREE.Vector3;
  private readonly ahead: THREE.Vector3;
  private readonly right: THREE.Vector3;
  private readonly above: THREE.Vector3;
  private readonly before: THREE.Vector3;
  private eye: THREE.Vector3 | null;

  public constructor(
    heightField: HeightField,
    clearance: number,
    cameraClearance: number,
  ) {
    this.heightField = heightField;
    this.clearance = clearance;
    this.cameraClearance = cameraClearance;
    this.obstacles = [];
    this.route = new THREE.Vector3();
    this.ahead = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.above = new THREE.Vector3();
    this.before = new THREE.Vector3();
    this.eye = null;
  }

  public get eyePosition(): THREE.Vector3 | null {
    return this.eye;
  }

  public set camera(position: THREE.Vector3) {
    this.eye = position;
  }

  public set buildings(obstacles: readonly FlightObstacle[]) {
    this.obstacles = obstacles;
  }

  public floorAt(x: number, z: number): number {
    return (
      Math.max(this.heightField.getHeight(x, z), WATER.level) + this.clearance
    );
  }

  public clamp(
    position: THREE.Vector3,
    velocity: THREE.Vector3,
    delta: number,
  ): void {
    const before = this.before.copy(position);
    this.pushOut(position, velocity);
    this.keepClearOfCamera(position, velocity);
    const floor = this.floorAt(position.x, position.z);
    if (position.y < floor) {
      position.y = floor;
      if (velocity.y < 0) velocity.y = 0;
    }
    position
      .sub(before)
      .clampLength(0, FlightBounds.SHIFT * delta)
      .add(before);
    const lowest =
      this.floorAt(position.x, position.z) -
      this.clearance +
      FlightBounds.GROUND_GAP;
    position.y = Math.max(position.y, lowest);
  }

  public isSeen(position: THREE.Vector3, player: THREE.Vector3): boolean {
    if (!this.eye || !this.faceView(this.eye, player)) return false;
    const offset = this.route.copy(position).sub(this.eye);
    const depth = offset.dot(this.ahead);
    return (
      depth > 0 &&
      Math.abs(offset.dot(this.right)) < depth * FlightBounds.SEEN_SIDE &&
      Math.abs(offset.dot(this.above)) < depth * FlightBounds.SEEN_UP
    );
  }

  public enterFromSide(position: THREE.Vector3, player: THREE.Vector3): void {
    if (!this.eye || !this.faceView(this.eye, player)) return;
    const side = this.route.copy(position).sub(this.eye).dot(this.right);
    position
      .copy(this.eye)
      .addScaledVector(this.right, Math.sign(side || 1) * FlightBounds.ENTRY);
    position.y = Math.max(position.y, this.floorAt(position.x, position.z));
  }

  public goAround(from: THREE.Vector3, target: THREE.Vector3): void {
    const eye = this.eye;
    if (!eye) return;
    const room = this.cameraClearance + FlightBounds.AROUND;
    const route = this.route.copy(target).sub(from);
    const length = route.length();
    if (length < 1e-4) return;
    route.divideScalar(length);
    const along =
      (eye.x - from.x) * route.x +
      (eye.y - from.y) * route.y +
      (eye.z - from.z) * route.z;
    if (along <= 0 || along >= length) return;
    const sideX = -route.z;
    const sideZ = route.x;
    route.multiplyScalar(along).add(from).sub(eye);
    if (route.length() >= room) return;
    route.y = 0;
    if (route.lengthSq() < 1e-4) route.set(sideX, 0, sideZ);
    if (route.lengthSq() < 1e-4) route.set(1, 0, 0);
    route.normalize();
    target.x = eye.x + route.x * room;
    target.z = eye.z + route.z * room;
  }

  public keepInView(target: THREE.Vector3, player: THREE.Vector3): void {
    const eye = this.eye;
    if (!eye || !this.faceView(eye, player)) return;
    const { ahead, right, above } = this;
    const offset = this.route.copy(target).sub(eye);
    const near = this.cameraClearance + FlightBounds.AROUND;
    const short = near - offset.dot(ahead);
    if (short > 0) {
      const level = 1 - ahead.y * ahead.y;
      offset.x += (ahead.x * short) / level;
      offset.z += (ahead.z * short) / level;
    }
    const depth = offset.dot(ahead);
    const side = THREE.MathUtils.clamp(
      offset.dot(right),
      -depth * FlightBounds.VIEW_SIDE,
      depth * FlightBounds.VIEW_SIDE,
    );
    const rise = THREE.MathUtils.clamp(
      offset.dot(above),
      -depth * FlightBounds.VIEW_BELOW,
      depth * FlightBounds.VIEW_ABOVE,
    );
    target
      .copy(eye)
      .addScaledVector(ahead, depth)
      .addScaledVector(right, side)
      .addScaledVector(above, rise);
  }

  public lift(target: THREE.Vector3): void {
    this.pushOut(target, null);
    this.keepClearOfCamera(target, null);
    target.y = Math.max(target.y, this.floorAt(target.x, target.z));
  }

  private faceView(eye: THREE.Vector3, player: THREE.Vector3): boolean {
    this.ahead.copy(player).sub(eye);
    this.ahead.y += CAMERA.lookAtHeight;
    this.right.set(-this.ahead.z, 0, this.ahead.x);
    if (this.right.lengthSq() < 1e-4) return false;
    this.ahead.normalize();
    this.right.normalize();
    this.above.crossVectors(this.right, this.ahead);
    return true;
  }

  private pushOut(
    position: THREE.Vector3,
    velocity: THREE.Vector3 | null,
  ): void {
    for (const obstacle of this.obstacles) {
      let dx = position.x - obstacle.x;
      let dz = position.z - obstacle.z;
      let distance = Math.hypot(dx, dz);
      if (distance > obstacle.radius) continue;
      if (position.y > obstacle.top) return;
      if (distance < 1e-4) {
        dx = 1;
        dz = 0;
        distance = 1;
      }
      const nx = dx / distance;
      const nz = dz / distance;
      position.x = obstacle.x + nx * obstacle.radius;
      position.z = obstacle.z + nz * obstacle.radius;
      if (velocity) {
        const into = velocity.x * nx + velocity.z * nz;
        if (into < 0) {
          velocity.x -= into * nx;
          velocity.z -= into * nz;
        }
      }
      return;
    }
  }

  private keepClearOfCamera(
    position: THREE.Vector3,
    velocity: THREE.Vector3 | null,
  ): void {
    const eye = this.eye;
    if (!eye) return;
    const radius = this.cameraClearance;
    const dx = position.x - eye.x;
    const dy = position.y - eye.y;
    const dz = position.z - eye.z;
    const distance = Math.hypot(dx, dy, dz);
    if (distance >= radius) return;
    const scale = distance < 1e-4 ? 0 : 1 / distance;
    const nx = distance < 1e-4 ? 0 : dx * scale;
    const ny = distance < 1e-4 ? 1 : dy * scale;
    const nz = distance < 1e-4 ? 0 : dz * scale;
    position.set(eye.x + nx * radius, eye.y + ny * radius, eye.z + nz * radius);
    if (!velocity) return;
    const into = velocity.x * nx + velocity.y * ny + velocity.z * nz;
    if (into < 0) {
      velocity.x -= into * nx;
      velocity.y -= into * ny;
      velocity.z -= into * nz;
    }
  }
}
