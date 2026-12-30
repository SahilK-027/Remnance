import * as THREE from 'three';
import { PLAYER_SPLASHES } from '../../../Config/playerSplashes';
import { WATER_FOAM } from '../../../Config/waterFoam';
import type {
  PlayerSplashesSetup,
  SwimLimb,
} from '../../../Types/playerSplashes';
import type { SwimArm, SwimArmPoint } from '../../../Types/waterFoam';
import SwimFoam from './SwimFoam';
import WadeFoam from './WadeFoam';

export default class PlayerSplashes {
  private static readonly FAST_SWIM = 'swimSprint';

  private readonly player: PlayerSplashesSetup['player'];
  private readonly foam: PlayerSplashesSetup['foam'];
  private readonly covers: PlayerSplashesSetup['covers'];
  private readonly stepScale: PlayerSplashesSetup['stepScale'];
  private readonly wakeFrom: number;
  private readonly deepWade: SwimFoam | null;
  private readonly calmSwim: SwimFoam;
  private readonly fastSwim: SwimFoam;
  private readonly wade: WadeFoam;
  private readonly limbs: readonly SwimLimb[];
  private readonly elbow: THREE.Object3D;
  private readonly hand: THREE.Object3D;
  private readonly arm: SwimArm;
  private readonly place: THREE.Vector3;
  private wasAbove: boolean;
  private wasAirborne: boolean;
  private lastFall: number;

  public constructor(setup: PlayerSplashesSetup) {
    const { player, foam } = setup;
    this.player = player;
    this.foam = foam;
    this.covers = setup.covers;
    this.stepScale = setup.stepScale;
    this.wakeFrom = setup.wakeFrom ?? Infinity;
    this.deepWade =
      setup.wakeFrom === undefined
        ? null
        : new SwimFoam(foam, WATER_FOAM.swim.inyoWade);
    this.calmSwim = new SwimFoam(foam, WATER_FOAM.swim.inyo);
    this.fastSwim = new SwimFoam(foam, WATER_FOAM.swim.inyoFast);
    this.wade = new WadeFoam({
      foam,
      look: WATER_FOAM.wade.inyo,
      feet: PLAYER_SPLASHES.freestyle.feet.map((name) => player.bone(name)),
    });
    this.limbs = this.createLimbs();
    this.elbow = player.bone(PLAYER_SPLASHES.arm.elbow);
    this.hand = player.bone(PLAYER_SPLASHES.arm.hand);
    this.arm = {
      elbow: { side: 0, ahead: 0 },
      hand: { side: 0, ahead: 0 },
    };
    this.place = new THREE.Vector3();
    this.wasAbove = false;
    this.wasAirborne = false;
    this.lastFall = 0;
  }

  public step({ x, y, z }: THREE.Vector3Like): void {
    const { maxAnkle } = PLAYER_SPLASHES.step;
    if (this.player.isSwimming || y >= this.foam.level + maxAnkle) return;
    if (!this.covers(x, z) || this.isDeep) return;
    this.wade.plant({
      x,
      z,
      yaw: this.player.facing,
      speed: this.groundSpeed,
      isFront: true,
      scale: this.stepScale(this.player.position.y),
    });
  }

  public update(delta: number): void {
    this.updatePlunge();
    this.updateFreestyle();
    this.updateSwim(delta);
  }

  public destroy(): void {
    this.deepWade?.destroy();
    this.calmSwim.destroy();
    this.fastSwim.destroy();
    this.wade.destroy();
  }

  private get groundSpeed(): number {
    const { x, z } = this.player.rigidBody.body.linvel();
    return Math.hypot(x, z);
  }

  private get isDeep(): boolean {
    return this.foam.level - this.player.position.y > this.wakeFrom;
  }

  private isUnder(x: number, y: number, z: number): boolean {
    return y < this.foam.level && this.covers(x, z);
  }

  private updateSwim(delta: number): void {
    const { player } = this;
    const { x, y, z } = player.position;
    const isFree = !player.isRiding && !player.isInBoat;
    const isSwimming = isFree && player.isSwimming;
    const isFast = player.clipName === PlayerSplashes.FAST_SWIM;
    const speed = this.groundSpeed;
    const place = { x, z, yaw: player.facing, speed };
    if (isSwimming && !isFast) {
      this.placeArm(this.elbow, this.arm.elbow);
      this.placeArm(this.hand, this.arm.hand);
    }
    this.calmSwim.update(delta, {
      ...place,
      arm: this.arm,
      isSwimming: isSwimming && !isFast,
    });
    this.fastSwim.update(delta, { ...place, isSwimming: isSwimming && isFast });
    const isWading =
      isFree &&
      !player.isSwimming &&
      player.isGrounded &&
      this.isUnder(x, y, z);
    const { isDeep } = this;
    this.wade.update(delta, speed, isWading && !isDeep);
    this.deepWade?.update(delta, { ...place, isSwimming: isWading && isDeep });
  }

  private placeArm(bone: THREE.Object3D, point: SwimArmPoint): void {
    const { position, facing } = this.player;
    const { x, z } = this.place.setFromMatrixPosition(bone.matrixWorld);
    const sin = Math.sin(facing);
    const cos = Math.cos(facing);
    const awayX = x - position.x;
    const awayZ = z - position.z;
    point.side = Math.abs(awayX * cos - awayZ * sin);
    point.ahead = awayX * sin + awayZ * cos - WATER_FOAM.swim.inyo.contactAhead;
  }

  private updatePlunge(): void {
    const { position, isGrounded, isCarried, rigidBody } = this.player;
    const { speed, size } = PLAYER_SPLASHES.plunge;
    const isAbove = !this.isUnder(position.x, position.y, position.z);
    const fall = -rigidBody.body.linvel().y;
    const entry = Math.max(fall, this.lastFall);
    if (
      this.wasAbove &&
      !isAbove &&
      this.wasAirborne &&
      !isCarried &&
      entry >= speed.min
    ) {
      const share = Math.min(1, (entry - speed.min) / (speed.max - speed.min));
      this.foam.dive(
        position.x,
        position.z,
        THREE.MathUtils.lerp(size.min, size.max, share),
      );
    }
    this.wasAbove = isAbove;
    this.wasAirborne = !isGrounded;
    this.lastFall = fall;
  }

  private updateFreestyle(): void {
    if (this.player.clipName !== PlayerSplashes.FAST_SWIM) {
      for (const limb of this.limbs) {
        limb.isRising = false;
        limb.furthest = Infinity;
      }
      return;
    }
    const { turn } = PLAYER_SPLASHES.freestyle;
    for (const limb of this.limbs) {
      const { x, y, z } = limb.bone.getWorldPosition(this.place);
      const height = y - this.player.position.y;
      if (!limb.isRising) {
        limb.furthest = Math.min(limb.furthest, height);
        if (height > limb.furthest + turn) {
          limb.isRising = true;
          limb.furthest = height;
        }
        continue;
      }
      limb.furthest = Math.max(limb.furthest, height);
      if (height >= limb.furthest - turn) continue;
      limb.isRising = false;
      limb.furthest = height;
      this.splash(x, z, limb.isHand);
    }
  }

  private splash(x: number, z: number, isHand: boolean): void {
    const { hand, foot } = WATER_FOAM.freestyle;
    const velocity = this.player.rigidBody.body.linvel();
    if (!isHand) {
      this.foam.throwDrops({
        ...foot,
        x,
        z,
        carryX: velocity.x * foot.carry,
        carryZ: velocity.z * foot.carry,
      });
      return;
    }
    const { facing } = this.player;
    this.foam.splash(
      x + Math.sin(facing) * hand.ahead,
      z + Math.cos(facing) * hand.ahead,
      hand.size,
      {
        crown: hand.crown,
        drops: hand.drops,
        carryX: velocity.x * hand.carry,
        carryZ: velocity.z * hand.carry,
      },
    );
  }

  private createLimbs(): SwimLimb[] {
    const { hands, feet } = PLAYER_SPLASHES.freestyle;
    const limb = (name: string, isHand: boolean): SwimLimb => ({
      bone: this.player.bone(name),
      isHand,
      furthest: Infinity,
      isRising: false,
    });
    return [
      ...hands.map((name) => limb(name, true)),
      ...feet.map((name) => limb(name, false)),
    ];
  }
}
