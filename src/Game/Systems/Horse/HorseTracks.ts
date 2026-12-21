import * as THREE from 'three';
import { HORSE } from '../../../Config/horse';
import { WATER } from '../../../Config/water';
import type { HorsePrint, HorseTracksSetup } from '../../../Types/horse';
import type Horse from './Horse';

export default class HorseTracks {
  private readonly horse: Horse;
  private readonly prints: HorseTracksSetup['prints'];
  private readonly dust: HorseTracksSetup['dust'];
  private readonly spray: HorseTracksSetup['spray'];
  private readonly surfaceAt: HorseTracksSetup['surfaceAt'];

  public constructor(setup: HorseTracksSetup) {
    this.horse = setup.horse;
    this.prints = setup.prints;
    this.dust = setup.dust;
    this.spray = setup.spray;
    this.surfaceAt = setup.surfaceAt;
    this.setEvents();
  }

  public destroy(): void {
    this.horse.events.off('printed', this.onPrint);
    this.horse.events.off('plunged', this.onPlunge);
  }

  private readonly onPrint = (print: HorsePrint): void => {
    const { depth } = HORSE.prints;
    const { x, z, heading, length, width } = print;
    for (const patch of this.prints)
      patch?.addHoof(x, z, heading, length, width, depth);
    if (print.y < WATER.level - HORSE.spray.minDepth) this.splash(print);
    else this.kick(print);
  };

  private readonly onPlunge = (speed: number): void => {
    const { plunge, carry } = HORSE.spray;
    const { position, rotation } = this.horse.group;
    const sin = Math.sin(rotation.y);
    const cos = Math.cos(rotation.y);
    const share = Math.min(1, speed / HORSE.speed.trot);
    for (const side of [-1, 1])
      this.spray?.burst({
        x: position.x + sin * plunge.ahead + cos * plunge.side * side,
        z: position.z + cos * plunge.ahead - sin * plunge.side * side,
        carryX: sin * speed * carry,
        carryZ: cos * speed * carry,
        strength: plunge.strength * share,
      });
  };

  private setEvents(): void {
    this.horse.events.on('printed', this.onPrint);
    this.horse.events.on('plunged', this.onPlunge);
  }

  private splash({ x, z, heading, speed }: HorsePrint): void {
    const { carry, strength } = HORSE.spray;
    const share = Math.min(1, speed / HORSE.speed.gallop);
    this.spray?.burst({
      x,
      z,
      carryX: Math.cos(heading) * speed * carry,
      carryZ: Math.sin(heading) * speed * carry,
      strength: THREE.MathUtils.lerp(strength.min, strength.max, share),
    });
  }

  private kick({ x, y, z, heading, speed }: HorsePrint): void {
    const { from } = HORSE.dust;
    if (speed < from) return;
    const share = (speed - from) / (HORSE.speed.gallop - from);
    this.dust?.kick({
      x,
      y,
      z,
      heading,
      strength: Math.min(1, share),
      surface: this.surfaceAt(x, y, z),
    });
  }
}
