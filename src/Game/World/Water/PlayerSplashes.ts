import * as THREE from 'three';
import { PLAYER_SPLASHES } from '../../../Config/playerSplashes';
import { WATER } from '../../../Config/water';
import type {
  PlayerSplashesSetup,
  SwimLimb,
} from '../../../Types/playerSplashes';

export default class PlayerSplashes {
  private readonly player: PlayerSplashesSetup['player'];
  private readonly spray: PlayerSplashesSetup['spray'];
  private readonly limbs: readonly SwimLimb[];
  private readonly place: THREE.Vector3;
  private wasAbove: boolean;
  private wasAirborne: boolean;
  private lastFall: number;

  public constructor({ player, spray }: PlayerSplashesSetup) {
    this.player = player;
    this.spray = spray;
    this.limbs = this.createLimbs();
    this.place = new THREE.Vector3();
    this.wasAbove = false;
    this.wasAirborne = false;
    this.lastFall = 0;
  }

  public step({ x, y, z }: THREE.Vector3Like): void {
    const { maxAnkle, strength } = PLAYER_SPLASHES.step;
    if (y < WATER.level + maxAnkle) this.burst(x, z, strength);
  }

  public update(): void {
    this.updatePlunge();
    this.updateFreestyle();
  }

  private updatePlunge(): void {
    const { position, isGrounded, isCarried, rigidBody } = this.player;
    const { speed, strength } = PLAYER_SPLASHES.plunge;
    const isAbove = position.y > WATER.level;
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
      this.burst(
        position.x,
        position.z,
        THREE.MathUtils.lerp(strength.min, strength.max, share),
      );
    }
    this.wasAbove = isAbove;
    this.wasAirborne = !isGrounded;
    this.lastFall = fall;
  }

  private updateFreestyle(): void {
    if (this.player.clipName !== 'swimSprint') {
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
      this.burst(x, z, limb.strength);
    }
  }

  private burst(x: number, z: number, strength: number): void {
    const { carry } = PLAYER_SPLASHES;
    const velocity = this.player.rigidBody.body.linvel();
    this.spray.burst({
      x,
      z,
      carryX: velocity.x * carry,
      carryZ: velocity.z * carry,
      strength,
    });
  }

  private createLimbs(): SwimLimb[] {
    const { hands, feet, handStrength, footStrength } =
      PLAYER_SPLASHES.freestyle;
    const limb = (name: string, strength: number): SwimLimb => ({
      bone: this.player.bone(name),
      strength,
      furthest: Infinity,
      isRising: false,
    });
    return [
      ...hands.map((name) => limb(name, handStrength)),
      ...feet.map((name) => limb(name, footStrength)),
    ];
  }
}
