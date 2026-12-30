import * as THREE from 'three';
import type {
  FoamContact,
  WadeFoamSetup,
  WadeLook,
  WadeStep,
} from '../../../Types/waterFoam';
import type WaterFoam from './WaterFoam';

export default class WadeFoam {
  private static readonly EASE = 5; // per s, how fast the rings round standing feet come and go

  private readonly foam: WaterFoam;
  private readonly look: WadeLook;
  private readonly feet: readonly {
    readonly bone: THREE.Object3D;
    readonly contact: FoamContact;
  }[];
  private readonly place: THREE.Vector3;
  private calm: number; // 1 standing in the water, 0 walking or on land

  public constructor({ foam, look, feet }: WadeFoamSetup) {
    this.foam = foam;
    this.look = look;
    this.feet = feet.map((bone) => ({
      bone,
      contact: foam.addContact(look.contact),
    }));
    this.place = new THREE.Vector3();
    this.calm = 0;
  }

  public plant(step: WadeStep): void {
    const { foam, look } = this;
    const { x, z, yaw, speed, isFront, scale = 1 } = step;
    const size = look.size * scale;
    const width = look.width * Math.sqrt(scale);
    const share = Math.min(1.3, speed / look.speed);
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    if (look.isCalm && !isFront) {
      foam.throwDrops({
        x,
        z,
        count: 12 * share,
        out: [0.1, 0.7],
        up: [0.5, 1.6],
        size: [0.006, 0.016],
        ring: 0.08,
        carryX: sin * share,
        carryZ: cos * share,
      });
      foam.ring({
        x,
        z,
        yaw,
        radius: 0.15,
        speed: 0.5,
        width: 0.022,
        life: 0.95,
        arc: 2.1,
      });
      return;
    }
    foam.splash(x + sin * 0.05, z + cos * 0.05, size * (0.85 + 0.4 * share), {
      crown: 0.7,
      drops: 0.35,
      carryX: sin * speed * 0.35,
      carryZ: cos * speed * 0.35,
      life: 0.55,
    });
    if (look.isCalm) return;
    foam.ring({
      x,
      z,
      yaw,
      delay: 0.12,
      radius: size * 0.34,
      speed: 0.62,
      width: width * 0.8,
      life: 1.15,
      arc: 2.1,
    });
    this.lift(step, size, share);
  }

  public update(delta: number, speed: number, isWading: boolean): void {
    const share = speed / this.look.speed;
    const wanted = isWading
      ? 1 - THREE.MathUtils.smoothstep(share, 0.05, 0.4)
      : 0;
    this.calm += (wanted - this.calm) * Math.min(1, delta * WadeFoam.EASE);
    if (wanted === 0 && this.calm < 0.01) this.calm = 0;
    for (const { bone, contact } of this.feet) {
      if (this.calm === 0) {
        contact.set(0, 0, 0, 0);
        continue;
      }
      const { x, y, z } = bone.getWorldPosition(this.place);
      contact.set(x, z, 0, y < this.foam.level ? this.calm : 0);
    }
  }

  public destroy(): void {
    for (const { contact } of this.feet) contact.set(0, 0, 0, 0);
  }

  private lift(
    { x, z, yaw, speed }: WadeStep,
    size: number,
    share: number,
  ): void {
    const speedX = Math.sin(yaw) * speed;
    const speedZ = Math.cos(yaw) * speed;
    const delay = THREE.MathUtils.lerp(0.5, 0.2, Math.min(1, share));
    this.foam.throwDrops({
      x,
      z,
      delay,
      count: 5,
      out: [0.05, 0.35],
      up: [0.5, 1.5],
      size: [0.005, 0.012],
      ring: 0.05,
      carryX: speedX * 0.4,
      carryZ: speedZ * 0.4,
    });
    this.foam.churn({
      x,
      z,
      delay,
      radius: size * 0.42,
      width: 0.03,
      life: 0.5,
    });
  }
}
