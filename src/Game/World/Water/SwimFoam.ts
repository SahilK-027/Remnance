import * as THREE from 'three';
import type {
  FoamContact,
  SwimFoamPlace,
  SwimLook,
} from '../../../Types/waterFoam';
import WakeLines from './WakeLines';
import type WaterFoam from './WaterFoam';

export default class SwimFoam {
  private static readonly EASE = 6; // per s, how fast the wake follows a change of speed
  private static readonly MOVING = 0.35; // share of full speed that throws rings and foam

  private readonly foam: WaterFoam;
  private readonly look: SwimLook;
  private readonly wake: WakeLines;
  private readonly contact: FoamContact | null;
  private share: number; // of full speed, eased
  private nextStroke: number;
  private nextChurn: number;
  private nextBow: number;

  public constructor(foam: WaterFoam, look: SwimLook) {
    this.foam = foam;
    this.look = look;
    this.wake = new WakeLines(foam, { ...look, speed: look.spread });
    this.contact = look.contact ? foam.addContact(look.contact) : null;
    this.share = 0;
    this.nextStroke = 0;
    this.nextChurn = 0;
    this.nextBow = 0;
  }

  public update(delta: number, place: SwimFoamPlace): void {
    const { look, foam } = this;
    const { smoothstep } = THREE.MathUtils;
    const { x, z, yaw, isSwimming } = place;
    const wanted = isSwimming ? Math.min(1, place.speed / look.speed) : 0;
    this.share += (wanted - this.share) * Math.min(1, delta * SwimFoam.EASE);
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const aheadX = x + sin * look.ahead;
    const aheadZ = z + cos * look.ahead;
    this.contact?.set(
      x + sin * look.contactAhead,
      z + cos * look.contactAhead,
      yaw,
      isSwimming ? 1 - smoothstep(this.share, 0.1, 0.5) : 0,
    );
    if (place.arm) this.contact?.setArm(place.arm);
    const strength = isSwimming ? smoothstep(this.share, 0.12, 0.6) : 0;
    this.wake.update(delta, aheadX, aheadZ, yaw, strength * look.strength);
    if (!isSwimming || this.share < SwimFoam.MOVING) return;
    this.nextStroke -= delta;
    if (look.stroke > 0 && this.nextStroke <= 0) {
      this.nextStroke = look.stroke;
      this.stroke(aheadX, aheadZ, place);
    }
    this.nextChurn -= delta;
    if (look.churn && this.nextChurn <= 0) {
      this.nextChurn = look.churn.every;
      foam.churnBehind(x, z, yaw, look.churn);
    }
    this.nextBow -= delta;
    if (look.bow && this.nextBow <= 0) {
      this.nextBow = look.bow.every * (0.5 + Math.random());
      foam.churnBehind(x, z, yaw, look.bow);
    }
  }

  public destroy(): void {
    this.wake.destroy();
    this.contact?.set(0, 0, 0, 0);
  }

  private stroke(x: number, z: number, { yaw, speed }: SwimFoamPlace): void {
    const { foam, look } = this;
    const { half, width, strokeDrops } = look;
    foam.ring({
      x,
      z,
      yaw,
      radius: half,
      speed: look.spread,
      width: width * 0.95,
      life: look.life * 0.6,
      arc: 2,
    });
    if (strokeDrops === 0) return;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    for (const side of [-half, half])
      foam.throwDrops({
        x: x + cos * side,
        z: z - sin * side,
        count: strokeDrops,
        out: [0.1, 0.6],
        up: [0.5, 1.3],
        size: [width * 0.16, width * 0.34],
        ring: half * 0.2,
        carryX: sin * speed * 0.45,
        carryZ: cos * speed * 0.45,
      });
  }
}
