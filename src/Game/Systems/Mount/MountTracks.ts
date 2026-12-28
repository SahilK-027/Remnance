import * as THREE from 'three';
import { WATER } from '../../../Config/water';
import type { FootPrint } from '../../../Types/animals';
import type { MountConfig, MountTracksSetup } from '../../../Types/mount';
import type Mount from './Mount';

export default class MountTracks {
  private readonly mount: Mount;
  private readonly config: MountConfig;
  private readonly prints: MountTracksSetup['prints'];
  private readonly dust: MountTracksSetup['dust'];
  private readonly spray: MountTracksSetup['spray'];
  private readonly surfaceAt: MountTracksSetup['surfaceAt'];

  public constructor(setup: MountTracksSetup) {
    this.mount = setup.mount;
    this.config = setup.config;
    this.prints = setup.prints;
    this.dust = setup.dust;
    this.spray = setup.spray;
    this.surfaceAt = setup.surfaceAt;
    this.setEvents();
  }

  public destroy(): void {
    this.mount.events.off('printed', this.onPrint);
    this.mount.events.off('plunged', this.onPlunge);
  }

  private readonly onPrint = (print: FootPrint): void => {
    const { depth, shape } = this.config.prints;
    const { x, z, heading, length, width, speed } = print;
    const gait = Math.min(1, speed / this.config.speed.gallop);
    for (const patch of this.prints)
      if (shape === 'paw')
        patch?.addPaw(x, z, heading, length, width, gait, depth);
      else patch?.addHoof(x, z, heading, length, width, depth);
    if (print.y < WATER.level - this.config.spray.minDepth) this.splash(print);
    else this.kick(print);
  };

  private readonly onPlunge = (speed: number): void => {
    const { plunge, carry } = this.config.spray;
    const { position, rotation } = this.mount.group;
    const sin = Math.sin(rotation.y);
    const cos = Math.cos(rotation.y);
    const share = Math.min(1, speed / this.config.speed.trot);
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
    this.mount.events.on('printed', this.onPrint);
    this.mount.events.on('plunged', this.onPlunge);
  }

  private splash({ x, z, heading, speed }: FootPrint): void {
    const { carry, strength } = this.config.spray;
    const share = Math.min(1, speed / this.config.speed.gallop);
    this.spray?.burst({
      x,
      z,
      carryX: Math.cos(heading) * speed * carry,
      carryZ: Math.sin(heading) * speed * carry,
      strength: THREE.MathUtils.lerp(strength.min, strength.max, share),
    });
  }

  private kick({ x, y, z, heading, speed }: FootPrint): void {
    const { from } = this.config.dust;
    if (speed < from) return;
    const share = (speed - from) / (this.config.speed.gallop - from);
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
