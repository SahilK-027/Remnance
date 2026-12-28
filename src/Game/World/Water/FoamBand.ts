import type * as THREE from 'three';
import bandFragment from '../../../Shaders/WaterFoam/band.frag';
import type { BandLook } from '../../../Types/waterFoam';
import FoamRibbon from './FoamRibbon';
import FoamTrail from './FoamTrail';
import type WaterFoam from './WaterFoam';

export default class FoamBand {
  private static readonly SIDES = [-1, 1] as const;
  private static readonly SPREAD = 2; // higher opens faster behind the hull, then runs straighter

  private readonly foam: WaterFoam;
  private readonly look: BandLook;
  private readonly trail: FoamTrail;
  private readonly material: THREE.ShaderMaterial;
  private readonly ribbon: FoamRibbon;

  public constructor(foam: WaterFoam, look: BandLook) {
    this.foam = foam;
    this.look = look;
    this.trail = new FoamTrail(look.life);
    this.material = foam.createRibbonMaterial(bandFragment, {
      uCell: { value: look.cell },
      uEdge: { value: look.edge },
      uFill: { value: look.fill },
      uWander: { value: look.wander },
    });
    this.ribbon = new FoamRibbon(this.material, 1);
    foam.group.add(this.ribbon.mesh);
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
    for (let row = 0; row < trail.length; row++) this.write(row);
    ribbon.show(trail.length);
    trail.lay(delta);
  }

  public destroy(): void {
    this.ribbon.destroy();
    this.material.dispose();
  }

  private write(row: number): void {
    const { half, grow, life } = this.look;
    const sample = this.trail.at(row);
    const age = (this.foam.time - sample.time) / life;
    const width = half + grow * (1 - (1 - age) ** FoamBand.SPREAD);
    for (const side of FoamBand.SIDES) {
      const x = sample.x + sample.sideX * width * side;
      const z = sample.z + sample.sideZ * width * side;
      this.ribbon.setPoint(0, row, side, x, z, width);
      this.ribbon.setLine(0, row, side, sample.distance, age, sample.strength);
    }
  }
}
