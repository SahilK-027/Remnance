import * as THREE from 'three';
import { WIND_TRIAL } from '../../../../Config/windTrial';
import type { ShrineTrialHost } from '../../../../Types/shrines';
import type { WindSide } from '../../../../Types/windTrial';
import FanWindLines from './FanWindLines';

interface Wheel {
  readonly part: THREE.Group;
  readonly rest: THREE.Quaternion;
  readonly ratio: number; // turns per blade turn, signed
}

interface Fan {
  readonly side: WindSide;
  readonly centre: THREE.Vector3; // hall-local
  readonly wheels: readonly Wheel[];
  angle: number; // rad, blade turn so far
  speed: number; // rad/s
}

export default class WindFans {
  private static readonly AXIS = new THREE.Vector3(1, 0, 0); // fans turn about their local x

  private readonly fans: Fan[];
  private readonly turn: THREE.Quaternion;

  private readonly lines: FanWindLines;

  public readonly push: THREE.Vector2; // m/s on Inyo's feet along hall x and z

  public constructor(host: ShrineTrialHost) {
    this.turn = new THREE.Quaternion();
    this.push = new THREE.Vector2();
    this.lines = new FanWindLines(host.group);
    this.fans = WIND_TRIAL.fans.list.map((config) => {
      const centre = new THREE.Vector3();
      host.marker(config.marker, centre);
      centre.sub(host.group.position);
      const names = [config.blades, ...config.gears];
      const ratios = [1, ...WIND_TRIAL.fans.gearRatio];
      const wheels = names.map((name, index) => {
        const part = host.part(name);
        if (!part) throw new Error(`Wind fan part "${name}" is missing`);
        return {
          part,
          rest: part.quaternion.clone(),
          ratio: ratios[index] ?? 1,
        };
      });
      return { side: config.side, centre, wheels, angle: 0, speed: 0 };
    });
  }

  public update(delta: number, wind: number, feet: THREE.Vector3 | null): void {
    const blower = this.fans.find((fan) => fan.side === Math.sign(wind));
    if (blower)
      this.lines.update(
        delta,
        wind,
        blower.centre.x,
        blower.centre.y,
        blower.centre.z,
      );
    else this.lines.update(delta, 0, 0, 0, 0);
    const { spin, spinEase, reach, width, push } = WIND_TRIAL.fans;
    this.push.set(0, 0);
    for (const fan of this.fans) {
      const blowing = Math.sign(wind) === fan.side ? Math.abs(wind) : 0;
      const target = blowing * spin;
      fan.speed += (target - fan.speed) * Math.min(1, delta * spinEase);
      fan.angle = (fan.angle + fan.speed * delta) % (Math.PI * 2);
      for (const wheel of fan.wheels) {
        this.turn.setFromAxisAngle(WindFans.AXIS, fan.angle * wheel.ratio);
        wheel.part.quaternion.multiplyQuaternions(wheel.rest, this.turn);
      }
      if (!feet || blowing === 0) continue;
      const away = Math.abs(feet.x - fan.centre.x);
      const along = Math.abs(feet.z - fan.centre.z);
      if (away > reach || along > width) continue;
      const falloff = (1 - away / reach) * (1 - along / width);
      this.push.x += fan.side * blowing * push * falloff;
    }
  }

  public destroy(): void {
    this.lines.destroy();
  }
}
