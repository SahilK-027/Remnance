import * as THREE from 'three';
import { WATER_FOAM } from '../../../Config/waterFoam';
import wakeLineFragment from '../../../Shaders/WaterFoam/wakeLine.frag';
import type { TrailSample, WakeLook } from '../../../Types/waterFoam';
import FoamRibbon from './FoamRibbon';
import FoamTrail from './FoamTrail';
import type WaterFoam from './WaterFoam';

export default class WakeLines {
  private static readonly SIDES = [-1, 1] as const;
  private static readonly HURRY_FROM = [0.16, 0.35] as const; // ages between which foam starts to fade sooner, so none pops off beside the hull
  private static readonly EDGE = 2.4; // × the line's width, room for its torn edge

  private readonly foam: WaterFoam;
  private readonly look: WakeLook;
  private readonly trail: FoamTrail;
  private readonly material: THREE.ShaderMaterial;
  private readonly ribbon: FoamRibbon;
  private readonly before: THREE.Vector2;
  private readonly after: THREE.Vector2;
  private readonly point: THREE.Vector2;

  public constructor(foam: WaterFoam, look: WakeLook) {
    this.foam = foam;
    this.look = look;
    this.trail = new FoamTrail(look.life);
    this.material = foam.createRibbonMaterial(wakeLineFragment, {
      uSeed: { value: Math.random() * 9 },
      uGrainWidth: { value: look.width },
      uHead: { value: look.head },
      uTorn: { value: look.torn ?? 1 },
      uOpacity: { value: look.opacity ?? 1 },
      uSoftStart: { value: look.isSoftStart ? 1 : 0 },
    });
    this.ribbon = new FoamRibbon(this.material, WakeLines.SIDES.length);
    this.before = new THREE.Vector2();
    this.after = new THREE.Vector2();
    this.point = new THREE.Vector2();
    foam.group.add(this.ribbon.mesh);
  }

  public hurry(seconds: number): void {
    this.trail.hurry(seconds / this.look.life);
  }

  public update(
    delta: number,
    x: number,
    z: number,
    yaw: number,
    strength: number,
  ): void {
    const { trail, ribbon } = this;
    if (!trail.step(this.foam.time, x, z, yaw, strength)) {
      ribbon.show(0);
      return;
    }
    for (let row = 0; row < trail.length; row++)
      for (const [strip, side] of WakeLines.SIDES.entries())
        this.write(strip, row, side);
    ribbon.show(trail.length);
    trail.lay(delta);
  }

  public destroy(): void {
    this.ribbon.destroy();
    this.material.dispose();
  }

  private write(strip: number, row: number, side: number): void {
    const { trail, ribbon, look, before, after, point } = this;
    const sample = trail.at(row);
    const age = (this.foam.time - sample.time) / look.life;
    const [from, to] = WakeLines.HURRY_FROM;
    const fade = age + sample.hurry * THREE.MathUtils.smoothstep(age, from, to);
    const width = look.width * (0.75 + 0.45 * Math.min(1, age * 4));
    this.drift(trail.at(row - 1), side, before);
    this.drift(trail.at(Math.min(row + 1, trail.length - 1)), side, after);
    this.drift(sample, side, point);
    after.sub(before);
    const reach = (width * WakeLines.EDGE) / (after.length() || 1);
    for (const edge of WakeLines.SIDES) {
      ribbon.setPoint(
        strip,
        row,
        edge,
        point.x - after.y * reach * edge,
        point.y + after.x * reach * edge,
        width,
      );
      ribbon.setLine(strip, row, edge, sample.distance, fade, sample.strength);
    }
  }

  private drift(sample: TrailSample, side: number, out: THREE.Vector2): void {
    const { travel } = WATER_FOAM;
    const { half, speed } = this.look;
    const age = this.foam.time - sample.time;
    const away = half + speed * travel * (1 - Math.exp(-age / travel));
    out.set(
      sample.x + sample.sideX * side * away,
      sample.z + sample.sideZ * side * away,
    );
  }
}
