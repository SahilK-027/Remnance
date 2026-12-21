import * as THREE from 'three';
import { WATER } from '../../../Config/water';
import type { SprayBurst } from '../../../Types/water';
import { rollRange } from '../../Utils/random';

interface Drop {
  readonly position: THREE.Vector3;
  readonly velocity: THREE.Vector3;
  size: number; // m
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

  public constructor() {
    const { maxDrops, color, opacity } = WATER.spray;
    this.drops = Array.from({ length: maxDrops }, () => ({
      position: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      size: 0,
    }));
    this.matrix = new THREE.Matrix4();
    this.turn = new THREE.Quaternion();
    this.scale = new THREE.Vector3();
    this.way = new THREE.Vector3();
    this.geometry = new THREE.IcosahedronGeometry(1, 1);
    this.material = new THREE.MeshLambertMaterial({
      color,
      opacity,
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, maxDrops);
    this.live = 0;
    this.setMesh();
  }

  public burst({ x, z, carryX, carryZ, strength }: SprayBurst): void {
    const { count, outward, upward, size, spread } = WATER.spray;
    const drops = Math.round(rollRange(count) * strength);
    for (let i = 0; i < drops; i++) {
      const drop = this.drops[this.live];
      if (!drop) return;
      this.live++;
      const angle = Math.random() * Math.PI * 2;
      const push = rollRange(outward) * strength;
      const sin = Math.sin(angle);
      const cos = Math.cos(angle);
      drop.position.set(x + cos * spread, WATER.level, z + sin * spread);
      drop.velocity.set(
        cos * push + carryX,
        rollRange(upward) * Math.sqrt(strength),
        sin * push + carryZ,
      );
      drop.size = rollRange(size) * Math.sqrt(strength);
    }
  }

  public update(delta: number): void {
    const { gravity, streak } = WATER.spray;
    for (let i = this.live - 1; i >= 0; i--) {
      const drop = this.drops[i];
      if (!drop) continue;
      drop.velocity.y -= gravity * delta;
      drop.position.addScaledVector(drop.velocity, delta);
      if (drop.position.y < WATER.level) this.drop(i);
    }
    for (let i = 0; i < this.live; i++) {
      const drop = this.drops[i];
      if (!drop) continue;
      const { position, velocity, size } = drop;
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
  }
}
