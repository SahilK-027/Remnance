import * as THREE from 'three';
import { MAZE } from '../../../../Config/maze';
import { SHRINE_RENDER_ORDER } from '../../../../Config/shrines';
import fragmentShader from '../../../../Shaders/Shrine/mazeBarrier.frag';
import vertexShader from '../../../../Shaders/Shrine/surface.vert';
import type { MazeUniforms } from '../../../../Types/maze';
import { createMazeMaterial } from './mazeMaterial';

export default class MazeBarriers {
  private static readonly HIDDEN = 0.001;

  private readonly uniforms: MazeUniforms;
  private readonly geometry: THREE.PlaneGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly group: THREE.Group;

  public constructor(
    parent: THREE.Object3D,
    centre: THREE.Vector3,
    uniforms: MazeUniforms,
  ) {
    const { cells, cell, wallFoot, barrier } = MAZE;
    const width = cell - wallFoot;
    const half = (cells * cell) / 2;
    this.uniforms = uniforms;
    this.geometry = new THREE.PlaneGeometry(width, barrier.height);
    this.geometry.translate(0, barrier.height / 2, 0);
    this.material = createMazeMaterial({
      shared: uniforms,
      uniforms: { uSize: { value: new THREE.Vector2(width, barrier.height) } },
      vertexShader,
      fragmentShader,
      side: THREE.DoubleSide,
    });
    this.group = new THREE.Group();
    this.group.position.copy(centre);
    this.group.position.y += barrier.lift;
    for (const [x, z, turn] of [
      [0, half, 0],
      [0, -half, Math.PI],
      [half, 0, Math.PI / 2],
      [-half, 0, -Math.PI / 2],
    ] as const) {
      const mesh = new THREE.Mesh(this.geometry, this.material);
      mesh.position.set(x, 0, z);
      mesh.rotation.y = turn;
      mesh.renderOrder = SHRINE_RENDER_ORDER.mazeBarrier;
      this.group.add(mesh);
    }
    parent.add(this.group);
  }

  public update(): void {
    const { uShown, uBreak } = this.uniforms;
    const { HIDDEN } = MazeBarriers;
    this.group.visible = uShown.value > HIDDEN && uBreak.value < 1 - HIDDEN;
  }

  public destroy(): void {
    this.group.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
