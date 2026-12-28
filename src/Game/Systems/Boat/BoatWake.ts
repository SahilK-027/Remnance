import * as THREE from 'three';
import { WATER } from '../../../Config/water';
import { WATER_FOAM } from '../../../Config/waterFoam';
import type { FoamContact } from '../../../Types/waterFoam';
import FoamBand from '../../World/Water/FoamBand';
import WakeLines from '../../World/Water/WakeLines';
import type WaterFoam from '../../World/Water/WaterFoam';

export default class BoatWake {
  private static readonly EASE = 6; // per s, how fast the wake follows a change of speed
  private static readonly BLADE_CLEAR = 0.04; // over the water before the blade can splash again

  private readonly foam: WaterFoam;
  private readonly contact: FoamContact;
  private readonly lines: readonly {
    readonly ahead: number;
    readonly wake: WakeLines;
  }[];
  private readonly band: FoamBand;
  private share: number; // of full speed, eased
  private isBladeUp: boolean; // clear of the water, so the next dip splashes

  public constructor(foam: WaterFoam) {
    const { contact, lines, band } = WATER_FOAM.boat;
    this.foam = foam;
    this.contact = foam.addContact(contact);
    this.lines = lines.map(({ ahead, ...look }) => ({
      ahead,
      wake: new WakeLines(foam, look),
    }));
    this.band = new FoamBand(foam, band);
    this.share = 0;
    this.isBladeUp = false;
  }

  public update(
    delta: number,
    { position, rotation }: THREE.Object3D,
    speed: number,
    oarTip: THREE.Vector3Like | null,
  ): void {
    const { band } = WATER_FOAM.boat;
    const { clamp, smoothstep } = THREE.MathUtils;
    const wanted = clamp(speed / WATER_FOAM.boat.speed, -1, 1);
    this.share += (wanted - this.share) * Math.min(1, delta * BoatWake.EASE);
    const { x, z } = position;
    const yaw = rotation.y;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const still = 1 - smoothstep(Math.abs(this.share), 0.1, 0.5);
    this.contact.set(x, z, yaw, still);
    const strength = smoothstep(this.share, 0.12, 0.6);
    for (const { ahead, wake } of this.lines)
      wake.update(delta, x + sin * ahead, z + cos * ahead, yaw, strength);
    this.band.update(
      delta,
      x - sin * band.behind,
      z - cos * band.behind,
      yaw,
      strength,
    );
    this.updateOar(oarTip);
  }

  public destroy(): void {
    this.contact.set(0, 0, 0, 0);
    for (const { wake } of this.lines) wake.destroy();
    this.band.destroy();
  }

  private updateOar(oarTip: THREE.Vector3Like | null): void {
    if (!oarTip) {
      this.isBladeUp = false;
      return;
    }
    if (oarTip.y > WATER.level + BoatWake.BLADE_CLEAR) this.isBladeUp = true;
    if (!this.isBladeUp || oarTip.y > WATER.level) return;
    this.isBladeUp = false;
    const { size, crown, drops } = WATER_FOAM.boat.oar;
    this.foam.splash(oarTip.x, oarTip.z, size, { crown, drops });
  }
}
