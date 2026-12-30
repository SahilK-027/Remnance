import * as THREE from 'three';
import { WATER } from '../../../Config/water';
import { WATER_FOAM } from '../../../Config/waterFoam';
import type { DropsThrow, Span, SprayWall } from '../../../Types/waterFoam';

interface Drop {
  readonly position: THREE.Vector3;
  readonly velocity: THREE.Vector3;
  size: number;
  wait: number; // until it leaves the water
}

export default class WaterSpray {
  private static readonly UP = new THREE.Vector3(0, 1, 0);

  private readonly drops: readonly Drop[];
  private readonly matrix: THREE.Matrix4;
  private readonly turn: THREE.Quaternion;
  private readonly scale: THREE.Vector3;
  private readonly way: THREE.Vector3;
  private readonly geometry: THREE.IcosahedronGeometry;
  private readonly material: THREE.MeshLambertMaterial;
  private live: number; // drops in the air, kept at the front of the list

  public readonly mesh: THREE.InstancedMesh;
  public level: number; // y where drops start and end
  public wall: SprayWall | null; // a hull the drops stay out of

  public constructor() {
    const { maxDrops, color } = WATER.spray;
    this.drops = Array.from({ length: maxDrops }, () => ({
      position: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      size: 0,
      wait: 0,
    }));
    this.matrix = new THREE.Matrix4();
    this.turn = new THREE.Quaternion();
    this.scale = new THREE.Vector3();
    this.way = new THREE.Vector3();
    this.geometry = new THREE.IcosahedronGeometry(1, 1);
    this.material = new THREE.MeshLambertMaterial({
      color,
      emissiveIntensity: WATER_FOAM.dropGlowStrength,
    });
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, maxDrops);
    this.live = 0;
    this.level = WATER.level;
    this.wall = null;
    this.setMesh();
  }

  public throw(drops: DropsThrow): void {
    const { x, z, out, up, size, ring } = drops;
    const {
      y = this.level,
      carryX = 0,
      carryZ = 0,
      scale = 1,
      delay = 0,
    } = drops;
    const count = Math.round(drops.count);
    for (let i = 0; i < count; i++) {
      const drop = this.drops[this.live];
      if (!drop) return;
      this.live++;
      const angle = Math.random() * Math.PI * 2;
      const push = WaterSpray.roll(out) * scale;
      const sin = Math.sin(angle);
      const cos = Math.cos(angle);
      drop.position.set(x + sin * ring, y, z + cos * ring);
      drop.velocity.set(
        sin * push + carryX,
        WaterSpray.roll(up) * scale,
        cos * push + carryZ,
      );
      drop.size = WaterSpray.roll(size) * scale;
      drop.wait = delay;
    }
  }

  public setLight(light: THREE.Color): void {
    this.material.emissive.setHex(WATER_FOAM.dropGlow).multiply(light);
  }

  public update(delta: number): void {
    const { gravity, streak } = WATER.spray;
    for (let i = this.live - 1; i >= 0; i--) {
      const drop = this.drops[i];
      if (!drop) continue;
      if (drop.wait > 0) {
        drop.wait -= delta;
        continue;
      }
      drop.velocity.y -= gravity * delta;
      drop.position.addScaledVector(drop.velocity, delta);
      if (drop.position.y < this.level) this.drop(i);
    }
    for (let i = 0; i < this.live; i++) {
      const drop = this.drops[i];
      if (!drop) continue;
      const { position, velocity } = drop;
      this.wall?.turnBack(position, velocity);
      const size = drop.wait > 0 ? 0 : drop.size;
      const length = size * (1 + streak * velocity.length());
      this.turn.setFromUnitVectors(
        WaterSpray.UP,
        this.way.copy(velocity).normalize(),
      );
      this.scale.set(size, length, size);
      this.matrix.compose(position, this.turn, this.scale);
      this.mesh.setMatrixAt(i, this.matrix);
    }
    if (this.live > 0) this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.count = this.live;
  }

  public destroy(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.mesh.dispose();
    this.mesh.removeFromParent();
  }

  private setMesh(): void {
    this.mesh.name = 'WaterSpray';
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
  }

  private drop(index: number): void {
    this.live--;
    const fallen = this.drops[index];
    const last = this.drops[this.live];
    if (!fallen || !last) return;
    fallen.position.copy(last.position);
    fallen.velocity.copy(last.velocity);
    fallen.size = last.size;
    fallen.wait = last.wait;
  }

  private static roll([from, to]: Span): number {
    return THREE.MathUtils.lerp(from, to, Math.random());
  }
}
