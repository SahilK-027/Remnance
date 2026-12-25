import * as THREE from 'three';
import { FIRE } from '../../../Config/fire';
import type { BodyFlameConfig } from '../../../Types/fire';
import type FlameCards from './FlameCards';

export default class BodyFire {
  private readonly flames: FlameCards;
  private readonly root: THREE.Object3D;
  private readonly parts: readonly {
    readonly bone: THREE.Object3D;
    readonly size: number;
    readonly offset: readonly [number, number];
  }[];
  private readonly point: THREE.Vector3;
  private heat: number;
  private time: number;

  public constructor(
    flames: FlameCards,
    root: THREE.Object3D,
    parts: readonly BodyFlameConfig[],
  ) {
    this.flames = flames;
    this.root = root;
    this.parts = parts.map(({ bone: name, size, offset }) => {
      const bone = root.getObjectByName(name);
      if (!bone) throw new Error(`The burning body has no bone "${name}"`);
      return { bone, size, offset };
    });
    this.point = new THREE.Vector3();
    this.heat = 0;
    this.time = 0;
  }

  public get strength(): number {
    return this.heat;
  }

  public putOut(): void {
    this.heat = 0;
  }

  public update(delta: number, isBurning: boolean): void {
    const { rise, fall, flameHeat } = FIRE.player;
    this.heat = THREE.MathUtils.damp(
      this.heat,
      isBurning ? 1 : 0,
      isBurning ? rise : fall,
      delta,
    );
    if (this.heat < 0.03) return;
    this.time += delta;
    const { y: yaw } = this.root.rotation;
    const heat = this.heat < 0.7 ? this.heat : this.heat * flameHeat;
    this.parts.forEach(({ bone, size, offset }, index) => {
      const [side, behind] = offset;
      const { x, y, z } = bone.getWorldPosition(this.point);
      const flameX = x + Math.cos(yaw) * side - Math.sin(yaw) * behind;
      const flameZ = z - Math.sin(yaw) * side - Math.cos(yaw) * behind;
      const seed = (index * 0.37 + 0.11) % 1;
      this.flames.addFlame(flameX, y - size * 0.3, flameZ, size, seed, heat);
      if (index === 1)
        this.flames.add('glow', x, y, z, size * 3.2, seed, this.heat);
      this.flames.addEmber(x, y, z, seed, this.time, this.heat);
      if (index % 2 === 1) return;
      const climb = (this.time * 0.9 + seed) % 1;
      this.flames.add(
        'scrap',
        x,
        y + climb * 1.1,
        z,
        0.24 * (1.1 - climb),
        seed,
        this.heat,
      );
    });
  }
}
