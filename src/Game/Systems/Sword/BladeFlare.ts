import * as THREE from 'three';
import { SWORD } from '../../../Config/sword';
import flareFragmentShader from '../../../Shaders/Sword/bladeFlare.frag';
import flareVertexShader from '../../../Shaders/Sword/bladeFlare.vert';
import { createSlashMaterial } from './slashMaterial';

export default class BladeFlare {
  private static readonly ORDER = 9;

  private readonly shape: THREE.Matrix4;
  private readonly uPower: THREE.IUniform<number>;
  private power: number;

  public readonly mesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;

  public constructor() {
    const { height, width, length } = SWORD.slash.flare;
    this.shape = new THREE.Matrix4()
      .makeScale(width, length, width)
      .setPosition(0, height, 0);
    this.uPower = { value: 0 };
    this.power = 0;
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16),
      createSlashMaterial(flareVertexShader, flareFragmentShader, {
        uPower: this.uPower,
      }),
    );
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = BladeFlare.ORDER;
    this.mesh.visible = false;
  }

  public update(
    delta: number,
    sword: THREE.Object3D,
    power: number, // from how fast the blade slashes
    share: number, // 0 while the blade is calm to 1 in a slash
  ): void {
    const { fade } = SWORD.slash.flare;
    this.power = Math.max(power, this.power * Math.exp(-fade * delta));
    this.uPower.value = this.power * share;
    this.mesh.visible = this.uPower.value > 0.01;
    if (!this.mesh.visible) return;
    this.mesh.matrix.multiplyMatrices(sword.matrixWorld, this.shape);
    this.mesh.matrixWorldNeedsUpdate = true;
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
