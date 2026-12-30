import { WATER } from '../../../Config/water';
import { WATER_FOAM } from '../../../Config/waterFoam';
import type { FootPrint } from '../../../Types/animals';
import type { MountConfig, MountTracksSetup } from '../../../Types/mount';
import SwimFoam from '../../World/Water/SwimFoam';
import WadeFoam from '../../World/Water/WadeFoam';
import type Mount from './Mount';

export default class MountTracks {
  private static readonly CALM_PLUNGE = 0.4; // least share of the splash, however slowly he slides in

  private readonly mount: Mount;
  private readonly config: MountConfig;
  private readonly prints: MountTracksSetup['prints'];
  private readonly dust: MountTracksSetup['dust'];
  private readonly foam: MountTracksSetup['foam'];
  private readonly pool: MountTracksSetup['pool'];
  private readonly swim: SwimFoam | null;
  private readonly wade: WadeFoam | null;
  private readonly poolWade: WadeFoam | null;
  private readonly surfaceAt: MountTracksSetup['surfaceAt'];

  public constructor(setup: MountTracksSetup) {
    this.mount = setup.mount;
    this.config = setup.config;
    this.prints = setup.prints;
    this.dust = setup.dust;
    this.foam = setup.foam;
    this.pool = setup.pool;
    this.swim = this.createSwim();
    this.wade = this.createWade(this.foam);
    this.poolWade = this.createWade(this.pool?.foam ?? null);
    this.surfaceAt = setup.surfaceAt;
    this.setEvents();
  }

  public update(delta: number): void {
    const { group, speed } = this.mount;
    const { x, y, z } = group.position;
    const isSwimming = group.visible && this.mount.isSwimming;
    this.swim?.update(delta, {
      x,
      z,
      yaw: group.rotation.y,
      speed,
      isSwimming,
    });
    const isWading = group.visible && !isSwimming && y < WATER.level;
    this.wade?.update(delta, speed, isWading);
    const isInPool =
      group.visible && (this.pool?.isIn(group.position) ?? false);
    this.poolWade?.update(delta, speed, isInPool);
  }

  public destroy(): void {
    this.swim?.destroy();
    this.wade?.destroy();
    this.poolWade?.destroy();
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
    const { pool } = this;
    if (pool?.isIn(print))
      this.splash(print, this.poolWade, pool.stepScale(print.y));
    else if (print.y < WATER.level - this.config.spray.minDepth)
      this.splash(print, this.wade);
    else this.kick(print);
  };

  private readonly onPlunge = (speed: number): void => {
    const { plunge, carry } = this.config.spray;
    const { position, rotation } = this.mount.group;
    const sin = Math.sin(rotation.y);
    const cos = Math.cos(rotation.y);
    const share = Math.min(1, speed / this.config.speed.trot);
    for (const side of [-1, 1])
      this.foam?.splash(
        position.x + sin * plunge.ahead + cos * plunge.side * side,
        position.z + cos * plunge.ahead - sin * plunge.side * side,
        plunge.size * Math.max(share, MountTracks.CALM_PLUNGE),
        { carryX: sin * speed * carry, carryZ: cos * speed * carry },
      );
  };

  private setEvents(): void {
    this.mount.events.on('printed', this.onPrint);
    this.mount.events.on('plunged', this.onPlunge);
  }

  private createSwim(): SwimFoam | null {
    const look = WATER_FOAM.swim[this.config.foam];
    return this.foam ? new SwimFoam(this.foam, look) : null;
  }

  private createWade(foam: MountTracksSetup['foam']): WadeFoam | null {
    if (!foam) return null;
    const feet = this.config.legs.flatMap(({ sole }) => {
      const bone = this.mount.group.getObjectByName(sole[0] ?? '');
      return bone ? [bone] : [];
    });
    const look = WATER_FOAM.wade[this.config.foam];
    return new WadeFoam({ foam, look, feet });
  }

  private splash(
    { x, z, heading, speed }: FootPrint,
    wade: WadeFoam | null,
    scale = 1,
  ): void {
    const { position } = this.mount.group;
    const aheadX = Math.cos(heading);
    const aheadZ = Math.sin(heading);
    wade?.plant({
      x,
      z,
      yaw: Math.atan2(aheadX, aheadZ),
      speed,
      isFront: (x - position.x) * aheadX + (z - position.z) * aheadZ > 0,
      scale,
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
