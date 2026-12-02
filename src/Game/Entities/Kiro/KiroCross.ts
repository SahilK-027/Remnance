import * as THREE from 'three';
import { KIRO } from '../../../Config/kiro';
import { WATER } from '../../../Config/water';
import type { WolfSenses } from '../../../Types/wolves';
import type HeightField from '../../World/Terrain/HeightField';
import type KiroMotion from './KiroMotion';

export default class KiroCross {
  private readonly motion: KiroMotion;
  private readonly heightField: HeightField;
  private fromX: number;
  private fromZ: number;
  private toX: number;
  private toZ: number;
  private length: number; // m
  private share: number; // 0 to 1 across
  private region: number; // the region on the far side

  public isActive: boolean;

  public constructor(motion: KiroMotion, heightField: HeightField) {
    this.motion = motion;
    this.heightField = heightField;
    this.fromX = 0;
    this.fromZ = 0;
    this.toX = 0;
    this.toZ = 0;
    this.length = 1;
    this.share = 0;
    this.region = 0;
    this.isActive = false;
  }

  public start(inyo: Readonly<WolfSenses>): boolean {
    const config = KIRO.cross;
    const { body, grid } = this.motion;
    const field = this.heightField;
    const towardX = inyo.x - body.x;
    const towardZ = inyo.z - body.z;
    const distance = Math.hypot(towardX, towardZ) || 1;
    const stepX = towardX / distance;
    const stepZ = towardZ / distance;
    const minHeight = WATER.level + config.minAboveWater;
    let previous = field.getHeight(body.x, body.z);
    const steps = Math.min(config.max, distance);
    for (let metre = 1; metre <= steps; metre++) {
      const x = body.x + stepX * metre;
      const z = body.z + stepZ * metre;
      const height = field.getHeight(x, z);
      if (height < minHeight || Math.abs(height - previous) > config.maxSlope)
        return false;
      previous = height;
      if (grid.overlap(x, z) > 0) return false;
      const region = grid.regionAt(x, z);
      if (
        region === body.region &&
        !this.isNearBorder(x, z, region) &&
        !grid.walkable(x, z, region)
      )
        return false;
      if (region === inyo.region && grid.walkable(x, z, region)) {
        this.fromX = body.x;
        this.fromZ = body.z;
        this.toX = x;
        this.toZ = z;
        this.length = metre;
        this.share = 0;
        this.region = region;
        this.isActive = true;
        return true;
      }
    }
    return false;
  }

  public update(delta: number): void {
    const config = KIRO.cross;
    const motion = this.motion;
    const { body, rig } = motion;
    const speed = rig.clipSpeed('Trot') * config.trotScale;
    this.share = Math.min(1, this.share + (speed * delta) / this.length);
    body.x = this.fromX + (this.toX - this.fromX) * this.share;
    body.z = this.fromZ + (this.toZ - this.fromZ) * this.share;
    body.agent.x = body.x;
    body.agent.z = body.z;
    const turn = config.turnRate * delta;
    body.agent.yaw += THREE.MathUtils.clamp(
      motion.yawTo(
        this.toX + (this.toX - this.fromX),
        this.toZ + (this.toZ - this.fromZ),
      ),
      -turn,
      turn,
    );
    body.desiredYaw = body.agent.yaw;
    body.yawVelocity = 0;
    body.headingX = Number.NaN;
    body.speed = speed;
    body.desiredSpeed = speed;
    rig.play('Trot', { fade: 0.25 });
    rig.setTimeScale(config.trotScale);
    if (this.share < 1) return;
    this.isActive = false;
    motion.placeAt(body.x, body.y, body.z, body.agent.yaw);
    body.region = this.region;
  }

  private isNearBorder(x: number, z: number, region: number): boolean {
    const grid = this.motion.grid;
    const strip = KIRO.cross.borderStrip;
    return (
      grid.regionAt(x + strip, z) !== region ||
      grid.regionAt(x - strip, z) !== region ||
      grid.regionAt(x, z + strip) !== region ||
      grid.regionAt(x, z - strip) !== region
    );
  }
}
