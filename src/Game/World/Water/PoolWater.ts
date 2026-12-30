import * as THREE from 'three';
import { POOL_WATER } from '../../../Config/poolWater';
import { SHRINE_HALL } from '../../../Config/shrines';
import { TERRAIN } from '../../../Config/terrain';
import { WATER } from '../../../Config/water';
import type { DayPreset } from '../../../Types/dayNight';
import type {
  PoolBed,
  PoolShape,
  PoolWaterSetup,
} from '../../../Types/poolWater';
import type { ShrineHallName } from '../../../Types/shrines';
import { createPoolBed, isInPool } from './poolBed';
import type Water from './Water';
import WaterFoam from './WaterFoam';
import type Waterline from './Waterline';
import WaterSpray from './WaterSpray';

export default class PoolWater {
  private static readonly NO_SEA = 1e6; // m from the middle of the island where sea foam would begin

  private readonly bed: PoolBed;
  private readonly forward: THREE.Vector3;
  private hall: PoolShape | null;
  private isIndoors: boolean;

  public readonly spray: WaterSpray;
  public readonly foam: WaterFoam;
  public readonly waterline: Waterline; // Inyo's own, so only she gets wet at a pool's level; its colour is this foam's, even far from a pool
  public readonly mesh: THREE.Mesh; // the basin in the old ruins

  public constructor(water: Water, { noise, web }: PoolWaterSetup) {
    this.bed = createPoolBed(POOL_WATER.ruins);
    this.forward = new THREE.Vector3();
    this.hall = null;
    this.isIndoors = false;
    this.spray = new WaterSpray();
    this.foam = new WaterFoam({ noise, web, spray: this.spray });
    this.waterline = water.waterline.fork(this.foam.uniforms.uFoamColor);
    this.mesh = this.createMesh(water);
    this.leaveHall();
  }

  public get level(): number {
    return this.foam.level;
  }

  public isIn({ x, y, z }: THREE.Vector3Like): boolean {
    return y < this.foam.level && this.covers(x, z);
  }

  public covers(x: number, z: number): boolean {
    if (!this.isIndoors) return isInPool(POOL_WATER.ruins, x, z);
    const [originX, , originZ] = SHRINE_HALL.origin;
    return this.hall !== null && isInPool(this.hall, x - originX, z - originZ);
  }

  public stepScale(feetY: number): number {
    const { base, perDepth } = POOL_WATER.steps;
    return base + Math.max(this.foam.level - feetY, 0) * perDepth;
  }

  public paw(x: number, z: number, yaw: number): void {
    const { size, splash, ring } = POOL_WATER.paw;
    this.foam.splash(x, z, size, splash);
    this.foam.ring({ ...ring, x, z, yaw });
  }

  public enterHall(name: ShrineHallName, level: number | null): void {
    const halls: Readonly<Partial<Record<ShrineHallName, PoolShape>>> =
      POOL_WATER.halls;
    this.isIndoors = true;
    this.hall = level === null ? null : (halls[name] ?? null);
    if (level !== null) this.foam.moveTo(level, null);
    this.show(this.hall !== null);
  }

  public leaveHall(): void {
    const { outline, level } = POOL_WATER.ruins;
    this.isIndoors = false;
    this.hall = null;
    this.foam.moveTo(level, outline);
    this.waterline.level = WATER.level;
    this.show(false);
  }

  public update(
    feet: THREE.Vector3,
    camera: THREE.Camera,
    day: DayPreset,
    delta: number,
  ): void {
    const { outline, nearWithin } = POOL_WATER.ruins;
    const isNear = this.isIndoors
      ? this.hall !== null
      : Math.hypot(feet.x - outline.x, feet.z - outline.z) < nearWithin;
    this.show(isNear);
    this.foam.relight(this.isIndoors ? null : day);
    if (!isNear) return;
    if (!this.isIndoors)
      this.waterline.level = this.covers(feet.x, feet.z)
        ? this.foam.level
        : WATER.level;
    if (this.isIndoors) this.waterline.update(delta);
    this.foam.follow(
      this.mesh.position,
      camera.getWorldDirection(this.forward),
    );
    this.foam.update(delta, this.isIndoors ? null : day);
    this.spray.update(delta);
  }

  public destroy(): void {
    this.foam.destroy();
    this.spray.destroy();
    this.bed.texture.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.removeFromParent();
  }

  private show(isShown: boolean): void {
    this.foam.group.visible = isShown;
    this.spray.mesh.visible = isShown;
  }

  private createMesh(water: Water): THREE.Mesh {
    const { bed } = this;
    const { ruins, rings, surface, depthColumn } = POOL_WATER;
    const { ripples } = WATER;
    const noiseShare = (bed.size / TERRAIN.width) * rings.noiseScale;
    const material = water.createMaterial({
      uHeightMap: { value: bed.texture },
      uHeightSize: { value: bed.texels },
      uHeightUv: { value: new THREE.Vector2(1 / bed.size, 0.5) },
      uHeightCentre: { value: new THREE.Vector2(bed.x, bed.z) },
      uWaterLevel: { value: 0 },
      uSeaFloor: { value: -depthColumn },
      uSeaEdge: {
        value: new THREE.Vector2(PoolWater.NO_SEA, PoolWater.NO_SEA * 2),
      },
      uNoiseScale1: { value: ripples.noiseScale1 * noiseShare },
      uNoiseScale2: { value: ripples.noiseScale2 * noiseShare },
      uNoiseDepthInfluence: { value: rings.bend },
      uBreakupMin: { value: rings.breakup[0] },
      uBreakupMax: { value: rings.breakup[1] },
      uDetailAmplitude: { value: surface.waveHeight },
      uColorDepthMax: { value: surface.deepAt },
      uReflectionValid: { value: 0 },
      uReflectionShoreFade: { value: surface.mirrorFade },
      uIceShape: { value: new THREE.Vector4(...surface.ice) },
    });
    const [round, across] = surface.segments;
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0, ruins.brim, round, across),
      material,
    );
    mesh.name = 'RuinsPool';
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(bed.x, ruins.level, bed.z);
    return mesh;
  }
}
