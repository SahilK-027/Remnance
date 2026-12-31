import * as THREE from 'three';
import { MAZE } from '../../../../Config/maze';
import { SHRINE_RENDER_ORDER } from '../../../../Config/shrines';
import fragmentShader from '../../../../Shaders/Shrine/mazeFloor.frag';
import vertexShader from '../../../../Shaders/Shrine/mazeFloor.vert';
import type {
  MazeLayout,
  MazePlan,
  MazeUniforms,
} from '../../../../Types/maze';
import { createMazeMaterial, MAZE_LAMP_SLOTS } from './mazeMaterial';
import { lampSpot } from './planMaze';

export default class MazeFloor {
  private static readonly GRID = MAZE.cells + 1;
  private static readonly LAMP_HOLE = 0.9;
  private static readonly COOLED = 6; // time after the walls start to rise when no light is left

  private readonly uniforms: MazeUniforms;
  private readonly sinking: THREE.DataTexture; // r wall along +x from a node, g wall along -z, b pier: 0 for none, else its place in the wave
  private readonly rising: THREE.DataTexture;
  private readonly lamps: THREE.Vector4[]; // xy spot, z reach, w 0 sinking 1 rising
  private readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  public constructor(
    parent: THREE.Object3D,
    centre: THREE.Vector3,
    uniforms: MazeUniforms,
  ) {
    this.uniforms = uniforms;
    this.sinking = MazeFloor.createMap();
    this.rising = MazeFloor.createMap();
    this.lamps = Array.from(
      { length: MAZE_LAMP_SLOTS },
      () => new THREE.Vector4(),
    );
    const span = MAZE.cells * MAZE.cell;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(span, span).rotateX(-Math.PI / 2),
      createMazeMaterial({
        shared: uniforms,
        uniforms: {
          uOld: { value: this.sinking },
          uNew: { value: this.rising },
          uLamps: { value: this.lamps },
        },
        vertexShader,
        fragmentShader,
      }),
    );
    this.mesh.position.copy(centre);
    this.mesh.position.y += MAZE.floorLift;
    this.mesh.renderOrder = SHRINE_RENDER_ORDER.mazeFloor;
    this.mesh.visible = false;
    parent.add(this.mesh);
  }

  public setSinking(plan: MazePlan | null, layout: MazeLayout | null): void {
    MazeFloor.write(this.sinking, plan);
    this.setLamps(layout, 0);
  }

  public setRising(plan: MazePlan | null, layout: MazeLayout | null): void {
    MazeFloor.write(this.rising, plan);
    this.setLamps(layout, 1);
  }

  public update(): void {
    const { trace } = MAZE.motion;
    const sink = this.uniforms.uSinkClock.value;
    const rise = this.uniforms.uRiseClock.value;
    this.mesh.visible =
      sink >= 0 ||
      (rise > -trace.lead - trace.spread && rise < MazeFloor.COOLED);
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.sinking.dispose();
    this.rising.dispose();
  }

  private static createMap(): THREE.DataTexture {
    const size = MazeFloor.GRID;
    const texture = new THREE.DataTexture(
      new Uint8Array(size * size * 4),
      size,
      size,
    );
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.needsUpdate = true;
    return texture;
  }

  private static write(
    texture: THREE.DataTexture,
    plan: MazePlan | null,
  ): void {
    const { data } = texture.image;
    if (!data) return;
    const size = MazeFloor.GRID;
    const code = (near: number): number => 1 + Math.round(near * 254);
    data.fill(0);
    for (const { column, row, isEast, near } of plan?.segments ?? []) {
      const at = isEast
        ? ((row - 0.5) * size + column) * 4 + 1
        : (row * size + column - 0.5) * 4;
      data[at] = code(near);
    }
    for (const { column, row, isPier, near } of plan?.nodes.values() ?? [])
      if (isPier) data[(row * size + column) * 4 + 2] = code(near);
    texture.needsUpdate = true;
  }

  private setLamps(layout: MazeLayout | null, isRising: 0 | 1): void {
    for (let i = 0; i < MAZE.lamps; i++) {
      const slot = this.lamps[isRising * MAZE.lamps + i];
      const lamp = layout?.lamps[i];
      if (!lamp) {
        slot?.set(0, 0, 0, isRising);
        continue;
      }
      const { x, z } = lampSpot(lamp);
      slot?.set(x, z, MazeFloor.LAMP_HOLE, isRising);
    }
  }
}
