import * as THREE from 'three';
import bowWaveFragment from '../../../Shaders/WaterFoam/bowWave.frag';
import bowWaveVertex from '../../../Shaders/WaterFoam/bowWave.vert';
import type { BowWaveLook } from '../../../Types/waterFoam';
import type WaterFoam from './WaterFoam';

export default class BowWave {
  private static readonly ROOM = { side: 0.45, end: 0.3 } as const; // water around the hull the foam can reach
  private static readonly FAINTEST = 0.02;
  private static readonly RUN_WRAP = 1000; // keeps the pattern precise

  private readonly place: THREE.Vector4; // x, z, yaw, strength
  private readonly run: THREE.IUniform<number>; // distance travelled
  private readonly geometry: THREE.PlaneGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly mesh: THREE.Mesh;

  public constructor(foam: WaterFoam, { half, long, width }: BowWaveLook) {
    const { side, end } = BowWave.ROOM;
    this.place = new THREE.Vector4();
    this.run = { value: 0 };
    this.geometry = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.material = foam.createRibbonMaterial(
      bowWaveFragment,
      {
        uBoat: { value: this.place },
        uSize: { value: new THREE.Vector2(half + side, long + end) },
        uHull: { value: new THREE.Vector2(half, long) },
        uWidth: { value: width },
        uRun: this.run,
      },
      bowWaveVertex,
    );
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    foam.group.add(this.mesh);
  }

  public update(
    x: number,
    z: number,
    yaw: number,
    strength: number,
    travelled: number,
  ): void {
    this.place.set(x, z, yaw, strength);
    this.run.value = (this.run.value + travelled) % BowWave.RUN_WRAP;
    this.mesh.visible = strength > BowWave.FAINTEST;
  }

  public destroy(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.mesh.removeFromParent();
  }
}
