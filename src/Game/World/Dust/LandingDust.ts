import * as THREE from 'three';
import { LANDING_DUST } from '../../../Config/landingDust';
import { WATER } from '../../../Config/water';
import type { FootSurface } from '../../../Types/audio';
import type {
  DustKick,
  DustPlayer,
  DustRelief,
  LandingDustEvents,
  LandingDustSetup,
} from '../../../Types/dust';
import EventEmitter from '../../Core/EventEmitter';
import type HeightField from '../Terrain/HeightField';
import DustCrowns from './DustCrowns';
import DustPuffs from './DustPuffs';
import DustRings from './DustRings';
import GroundColor from './GroundColor';

export default class LandingDust {
  private static readonly WISP = 1;
  private static readonly PUFF = 0;
  private static readonly GROUND_REACH = 0.5; // from the feet to the ground, past it she stands on an edge
  private static readonly MIN_UPRIGHT = 0.5; // ground normal height under which the ray met a side, not a top
  private static readonly SINKING = 0.5; // fall speed that means a closed glider is still dropping to the ground

  private readonly player: DustPlayer;
  private readonly heightField: HeightField;
  private readonly surfaces: LandingDustSetup['surfaces'];
  private readonly isInHall: () => boolean;
  private readonly isInPool: (feet: THREE.Vector3) => boolean;
  private readonly root: THREE.Group;
  private readonly bands: Record<string, THREE.IUniform<number>>; // cel lit and shade multipliers shared by every shape
  private readonly puffs: DustPuffs;
  private readonly rings: DustRings;
  private readonly crowns: DustCrowns;
  private readonly groundColor: GroundColor;
  private readonly dustColor: THREE.Color;
  private readonly crestColor: THREE.Color;
  private readonly white: THREE.Color;
  private readonly feet: THREE.Vector3;
  private readonly kickColor: THREE.Color;
  private elapsed: number;
  private airTime: number;
  private peakFall: number;
  private airGlide: boolean;
  private lastBurst: number;

  public readonly enabled: boolean;

  public readonly events: EventEmitter<LandingDustEvents>;

  public constructor(setup: LandingDustSetup) {
    this.player = setup.player;
    this.heightField = setup.heightField;
    this.surfaces = setup.surfaces;
    this.events = new EventEmitter();
    this.isInHall = setup.isInHall;
    this.isInPool = setup.isInPool;
    this.root = new THREE.Group();
    this.root.name = 'LandingDust';
    this.bands = {
      uLitMul: { value: LANDING_DUST.litMul },
      uShadeMul: { value: LANDING_DUST.shadeMul },
    };
    this.puffs = new DustPuffs(this.bands);
    this.setPuffs();
    this.rings = new DustRings(this.root, this.bands);
    this.crowns = new DustCrowns(this.root, this.bands);
    this.groundColor = new GroundColor(setup);
    this.dustColor = new THREE.Color();
    this.crestColor = new THREE.Color();
    this.white = new THREE.Color(1, 1, 1);
    this.feet = new THREE.Vector3();
    this.kickColor = new THREE.Color();
    this.elapsed = 0;
    this.airTime = 0;
    this.peakFall = 0;
    this.airGlide = false;
    this.lastBurst = -Infinity;
    this.enabled = LANDING_DUST.enabled;
    this.setRoot(setup.scene);
  }

  public onJumpLanded(moving: boolean): void {
    const player = this.player;
    if (player.isSwimming || player.isCarried) return;
    if (this.peakFall >= LANDING_DUST.fallSpeed.min) return;
    if (this.elapsed - this.lastBurst <= LANDING_DUST.burstGap) return;
    this.burst(
      moving
        ? LANDING_DUST.jumpLandStrengthMoving
        : LANDING_DUST.jumpLandStrength,
    );
  }

  public burst(strength: number): void {
    const player = this.player;
    const feet = this.feet.copy(player.position);
    const { hit, point } = player.groundHit;
    const isOverGround =
      hit && Math.abs(feet.y - point.y) < LandingDust.GROUND_REACH;
    if (isOverGround) feet.y = point.y;
    if (feet.y < WATER.level + LANDING_DUST.waterMargin) return;
    if (this.isInPool(feet)) return;
    this.events.emit('landed', strength);
    this.lastBurst = this.elapsed;
    const config = LANDING_DUST;
    const color = this.dustColor;
    const isOnTerrain = isOverGround && player.isOnTerrain;
    const floor = this.floorUnder(isOnTerrain);
    const grass = floor
      ? this.groundColor.paint(config.kick.colors[floor], color)
      : this.groundColor.sample(feet.x, feet.z, color);
    const onTurf = grass > config.turf;
    const relief: DustRelief = isOverGround ? this.reliefAt(feet) : () => 0;
    const crest = this.crestColor
      .copy(color)
      .lerp(this.white, config.ringLighten);
    const pick = (range: { min: number; max: number }): number =>
      THREE.MathUtils.lerp(range.min, range.max, strength);
    const velocity = player.rigidBody.body.linvel();
    const carryX = velocity.x * config.landCarry;
    const carryZ = velocity.z * config.landCarry;

    if (strength >= config.ringMinStrength && !onTurf)
      this.rings.spawn(
        feet,
        pick(config.ringDiameter),
        pick(config.ringDuration),
        crest,
        relief,
      );
    this.crowns.spawn(
      feet,
      pick(config.crownRadius) * (1 - 0.3 * grass),
      pick(config.crownHeight) * (1 - 0.6 * grass),
      pick(config.crownDuration),
      crest,
      relief,
    );

    const count = Math.round(
      pick(config.puffCount) * (1 - config.grassSuppress * grass),
    );
    const speed = pick(config.puffSpeed) * (1 - 0.4 * grass);
    const size = pick(config.puffSize) * (1 - config.grassShrink * grass);
    const lift = isOnTerrain ? config.grassLift * grass : 0;
    const life = pick(config.puffLife);
    const startAngle = Math.random() * Math.PI * 2;
    const clumps =
      strength >= config.clumpMinStrength
        ? 2 + (Math.random() < 0.5 ? 1 : 0)
        : count;
    const clumpAngles: number[] = [];
    for (let k = 0; k < clumps; k++)
      clumpAngles.push(
        startAngle +
          (k / clumps) * Math.PI * 2 +
          THREE.MathUtils.randFloat(-0.4, 0.4),
      );
    const spread = clumps === count ? 0.3 : config.clumpSpread;
    for (let i = 0; i < count; i++) {
      const lead = i < clumps;
      const angle =
        (clumpAngles[i % clumps] ?? 0) +
        THREE.MathUtils.randFloat(-spread, spread);
      const dirX = Math.cos(angle);
      const dirZ = Math.sin(angle);
      const puffSize =
        size *
        (lead
          ? THREE.MathUtils.randFloat(1.05, 1.4)
          : THREE.MathUtils.randFloat(0.45, 1));
      const puffSpeed =
        speed *
        (lead
          ? THREE.MathUtils.randFloat(0.65, 0.9)
          : THREE.MathUtils.randFloat(0.8, 1.3));
      this.puffs.emit({
        x: feet.x + dirX * config.puffSpawnRadius,
        y: feet.y + puffSize * 0.28 + lift,
        z: feet.z + dirZ * config.puffSpawnRadius,
        velocityX: dirX * puffSpeed + carryX,
        velocityY: THREE.MathUtils.randFloat(0.1, 0.5) * puffSpeed * 0.4,
        velocityZ: dirZ * puffSpeed + carryZ,
        life: life * THREE.MathUtils.randFloat(0.75, 1.25),
        size: puffSize,
        kind: LandingDust.PUFF,
        startScale: THREE.MathUtils.randFloat(0.25, 0.45),
        stretch: THREE.MathUtils.randFloat(0.9, 1.6),
        spin: THREE.MathUtils.randFloat(-0.5, 0.5),
        color,
      });
    }

    if (strength > config.billowMinStrength && grass < 0.3) {
      const inner = Math.round(count * 0.4);
      for (let i = 0; i < inner; i++) {
        const angle = Math.random() * Math.PI * 2;
        const dirX = Math.cos(angle);
        const dirZ = Math.sin(angle);
        const puffSize = size * THREE.MathUtils.randFloat(1.05, 1.4);
        const puffSpeed = speed * THREE.MathUtils.randFloat(0.25, 0.45);
        this.puffs.emit({
          x: feet.x + dirX * 0.15,
          y: feet.y + puffSize * 0.3,
          z: feet.z + dirZ * 0.15,
          velocityX: dirX * puffSpeed + carryX,
          velocityY: THREE.MathUtils.randFloat(0.2, 0.5),
          velocityZ: dirZ * puffSpeed + carryZ,
          life: life * THREE.MathUtils.randFloat(1, 1.25),
          size: puffSize,
          kind: LandingDust.PUFF,
          startScale: 0.3,
          stretch: THREE.MathUtils.randFloat(1, 1.25),
          spin: THREE.MathUtils.randFloat(-0.3, 0.3),
          color,
        });
      }
    }

    if (strength >= config.wispMinStrength && !onTurf) {
      const share =
        (strength - config.wispMinStrength) / (1 - config.wispMinStrength);
      const wisps = Math.round(
        THREE.MathUtils.lerp(config.wispCount.min, config.wispCount.max, share),
      );
      for (let i = 0; i < wisps; i++) {
        const angle =
          startAngle +
          ((i + 0.5) / wisps) * Math.PI * 2 +
          THREE.MathUtils.randFloat(-0.3, 0.3);
        const dirX = Math.cos(angle);
        const dirZ = Math.sin(angle);
        const wispSpeed = speed * THREE.MathUtils.randFloat(1.1, 1.4);
        const wispSize = size * THREE.MathUtils.randFloat(0.55, 0.8);
        this.puffs.emit({
          x: feet.x + dirX * config.puffSpawnRadius * 1.5,
          y: feet.y + wispSize * 0.5,
          z: feet.z + dirZ * config.puffSpawnRadius * 1.5,
          velocityX: dirX * wispSpeed + carryX,
          velocityY: THREE.MathUtils.randFloat(0.6, 1.2) * wispSpeed * 0.4,
          velocityZ: dirZ * wispSpeed + carryZ,
          life: life * THREE.MathUtils.randFloat(0.55, 0.75),
          size: wispSize,
          kind: LandingDust.WISP,
          startScale: 0.6,
          stretch: THREE.MathUtils.randFloat(0.9, 1.2),
          spin: THREE.MathUtils.randFloat(-2, 2),
          color: crest,
        });
      }
    }
  }

  public kick({ x, y, z, heading, strength, surface }: DustKick): void {
    if (!this.enabled) return;
    const { kick, grassLift, grassShrink } = LANDING_DUST;
    const color = this.kickColor.setHex(kick.colors[surface]);
    const grass = surface === 'grass' ? 1 : 0;
    const pick = (range: { min: number; max: number }): number =>
      THREE.MathUtils.lerp(range.min, range.max, strength);
    const count = Math.round(pick(kick.puffs));
    for (let i = 0; i < count; i++) {
      if (Math.random() > kick.amounts[surface]) continue;
      const angle =
        heading + Math.PI + THREE.MathUtils.randFloatSpread(kick.spread * 2);
      const speed = pick(kick.speed) * THREE.MathUtils.randFloat(0.6, 1.2);
      const size =
        pick(kick.size) *
        (1 - grassShrink * grass) *
        THREE.MathUtils.randFloat(0.7, 1.25);
      this.puffs.emit({
        x,
        y: y + size * 0.28 + grassLift * grass,
        z,
        velocityX: Math.cos(angle) * speed,
        velocityY: THREE.MathUtils.randFloat(0.3, 0.9) * speed * 0.5,
        velocityZ: Math.sin(angle) * speed,
        life: pick(kick.life) * THREE.MathUtils.randFloat(0.75, 1.25),
        size,
        kind: LandingDust.PUFF,
        startScale: THREE.MathUtils.randFloat(0.25, 0.45),
        stretch: THREE.MathUtils.randFloat(1, 1.6),
        spin: THREE.MathUtils.randFloat(-0.5, 0.5),
        color,
      });
    }
  }

  public warmUp(): void {
    this.groundColor.warmUp(this.player.position.x, this.player.position.z);
  }

  public update(delta: number): void {
    if (!this.enabled) return;
    this.elapsed += delta;
    this.updateFlight(delta);
    this.puffs.update(this.elapsed);
    this.rings.update(delta);
    this.crowns.update(delta);
  }

  public destroy(): void {
    this.events.destroy();
    this.puffs.destroy();
    this.rings.destroy();
    this.crowns.destroy();
    this.groundColor.destroy();
    this.root.removeFromParent();
  }

  private setPuffs(): void {
    this.root.add(this.puffs.mesh);
  }

  private setRoot(scene: THREE.Scene): void {
    scene.add(this.root);
  }

  private floorUnder(isOnTerrain: boolean): FootSurface | null {
    if (this.isInHall()) return null;
    const { colliderHandle } = this.player.groundHit;
    const surface =
      colliderHandle === null ? undefined : this.surfaces.get(colliderHandle);
    return surface ?? (isOnTerrain ? null : 'rock');
  }

  private reliefAt({ x, z }: THREE.Vector3): DustRelief {
    const { heightField, player } = this;
    if (this.isInHall()) return () => 0;
    if (player.isOnTerrain) {
      const base = heightField.getHeight(x, z);
      return (offsetX, offsetZ) =>
        heightField.getHeight(x + offsetX, z + offsetZ) - base;
    }
    const { normal } = player.groundHit;
    if (normal.y < LandingDust.MIN_UPRIGHT) return () => 0;
    const slopeX = -normal.x / normal.y;
    const slopeZ = -normal.z / normal.y;
    return (offsetX, offsetZ) => offsetX * slopeX + offsetZ * slopeZ;
  }

  private updateFlight(delta: number): void {
    const player = this.player;
    const config = LANDING_DUST;
    if (player.isSwimming || player.isCarried) {
      this.endFlight();
      return;
    }
    if (!player.isGrounded || player.isGliding) {
      this.airTime += delta;
      this.peakFall = Math.max(
        this.peakFall,
        -player.rigidBody.body.linvel().y,
      );
      if (player.isGliding) this.airGlide = true;
      return;
    }
    if (this.airTime <= 0) return;
    if (
      this.airGlide &&
      player.isAirborne &&
      player.rigidBody.body.linvel().y < -LandingDust.SINKING
    )
      return;
    if (this.airTime >= config.minAirTime) {
      if (this.peakFall >= config.fallSpeed.min) {
        const share =
          (this.peakFall - config.fallSpeed.min) /
          (config.fallSpeed.max - config.fallSpeed.min);
        this.burst(THREE.MathUtils.clamp(share, config.fallStrengthMin, 1));
      } else if (this.airGlide) this.burst(config.glideLandStrength);
    }
    this.endFlight();
  }

  private endFlight(): void {
    this.airTime = 0;
    this.peakFall = 0;
    this.airGlide = false;
  }
}
