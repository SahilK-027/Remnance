import type * as THREE from 'three';
import { WATER } from '../../../Config/water';
import type { FlightObstacle } from '../../../Types/pets';
import type HeightField from '../../World/Terrain/HeightField';

export default class FlightBounds {
  private readonly heightField: HeightField;
  private readonly clearance: number; // m over ground and water
  private readonly cameraClearance: number; // m the bird stays from the camera
  private obstacles: readonly FlightObstacle[];
  private eye: THREE.Vector3 | null; // live camera position the bird keeps clear of

  public constructor(
    heightField: HeightField,
    clearance: number,
    cameraClearance: number,
  ) {
    this.heightField = heightField;
    this.clearance = clearance;
    this.cameraClearance = cameraClearance;
    this.obstacles = [];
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

  public clamp(position: THREE.Vector3, velocity: THREE.Vector3): void {
    this.pushOut(position, velocity);
    this.keepClearOfCamera(position, velocity);
    const floor = this.floorAt(position.x, position.z);
    if (position.y >= floor) return;
    position.y = floor;
    if (velocity.y < 0) velocity.y = 0;
  }

  public lift(target: THREE.Vector3): void {
    this.pushOut(target, null);
    this.keepClearOfCamera(target, null);
    target.y = Math.max(target.y, this.floorAt(target.x, target.z));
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
