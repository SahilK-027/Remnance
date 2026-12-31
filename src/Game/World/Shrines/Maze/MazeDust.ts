import * as THREE from 'three';
import { MAZE } from '../../../../Config/maze';
import { SHRINE_RENDER_ORDER } from '../../../../Config/shrines';
import dustFragment from '../../../../Shaders/Shrine/mazeDust.frag';
import dustVertex from '../../../../Shaders/Shrine/mazeDust.vert';
import sparkFragment from '../../../../Shaders/Shrine/mazeSpark.frag';
import sparkVertex from '../../../../Shaders/Shrine/mazeSpark.vert';
import type { MazeSegment, MazeUniforms } from '../../../../Types/maze';
import { createMazeMaterial } from './mazeMaterial';
import { mazeSpot } from './planMaze';

interface DustSet {
  readonly count: number;
  readonly foot: THREE.BufferAttribute; // xyz where it starts, w its wall's place in the wave
  readonly drift: THREE.BufferAttribute; // xy way it rolls, z size, w random
}

export default class MazeDust {
  private static readonly SETTLED = 6; // time after the walls start to rise when all of it is gone

  private readonly centre: THREE.Vector3;
  private readonly uniforms: MazeUniforms;
  private readonly pixels: THREE.IUniform<number>; // height of the picture, so the lights keep their size
  private readonly bufferSize: THREE.Vector2;
  private readonly puffs: DustSet;
  private readonly sparks: DustSet;
  private readonly cloud: THREE.Mesh<
    THREE.InstancedBufferGeometry,
    THREE.ShaderMaterial
  >;
  private readonly lights: THREE.Points<
    THREE.BufferGeometry,
    THREE.ShaderMaterial
  >;

  public constructor(
    parent: THREE.Object3D,
    centre: THREE.Vector3,
    uniforms: MazeUniforms,
  ) {
    const { puffs, sparks } = MAZE.dust;
    this.centre = centre;
    this.uniforms = uniforms;
    this.pixels = { value: 1 };
    this.bufferSize = new THREE.Vector2();
    const quad = new THREE.PlaneGeometry(1, 1);
    const cloud = new THREE.InstancedBufferGeometry();
    cloud.setIndex(quad.index);
    cloud.setAttribute('position', quad.getAttribute('position'));
    cloud.setAttribute('uv', quad.getAttribute('uv'));
    cloud.instanceCount = puffs;
    this.puffs = {
      count: puffs,
      foot: new THREE.InstancedBufferAttribute(new Float32Array(puffs * 4), 4),
      drift: new THREE.InstancedBufferAttribute(new Float32Array(puffs * 4), 4),
    };
    const points = new THREE.BufferGeometry();
    points.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(sparks * 3), 3),
    );
    this.sparks = {
      count: sparks,
      foot: new THREE.BufferAttribute(new Float32Array(sparks * 4), 4),
      drift: new THREE.BufferAttribute(new Float32Array(sparks * 4), 4),
    };
    for (const [geometry, set] of [
      [cloud, this.puffs],
      [points, this.sparks],
    ] as const) {
      geometry.setAttribute('aFoot', set.foot);
      geometry.setAttribute('aDrift', set.drift);
    }
    this.cloud = new THREE.Mesh(
      cloud,
      createMazeMaterial({
        shared: uniforms,
        vertexShader: dustVertex,
        fragmentShader: dustFragment,
      }),
    );
    this.lights = new THREE.Points(
      points,
      createMazeMaterial({
        shared: uniforms,
        uniforms: { uPixel: this.pixels },
        vertexShader: sparkVertex,
        fragmentShader: sparkFragment,
      }),
    );
    this.lights.onBeforeRender = this.fitPicture;
    for (const mesh of [this.cloud, this.lights]) {
      mesh.frustumCulled = false;
      mesh.renderOrder = SHRINE_RENDER_ORDER.mazeDust;
      mesh.visible = false;
      parent.add(mesh);
    }
  }

  public scatter(segments: readonly MazeSegment[]): void {
    for (const { count, foot, drift } of [this.puffs, this.sparks]) {
      for (let i = 0; i < count; i++) {
        const segment = segments[i % segments.length];
        if (!segment) return;
        const { column, row, isEast, near } = segment;
        const spot = mazeSpot(column, row).add(this.centre);
        const slide = (Math.random() - 0.5) * MAZE.cell;
        const side = Math.random() < 0.5 ? -1 : 1;
        const off = side * (0.75 + Math.random() * 0.15);
        const lean = (Math.random() - 0.5) * 0.7;
        foot.setXYZW(
          i,
          spot.x + (isEast ? off : slide),
          spot.y,
          spot.z + (isEast ? slide : off),
          near,
        );
        drift.setXYZW(
          i,
          isEast ? side : lean,
          isEast ? lean : side,
          1.5 + Math.random() * 1.3,
          Math.random(),
        );
      }
      foot.needsUpdate = true;
      drift.needsUpdate = true;
    }
  }

  public update(): void {
    const { uSinkClock, uRiseClock, uRising } = this.uniforms;
    const clock = uRising.value === 1 ? uRiseClock.value : uSinkClock.value;
    const isMoving = clock > -1 && clock < MazeDust.SETTLED;
    this.cloud.visible = isMoving;
    this.lights.visible = isMoving;
  }

  public destroy(): void {
    for (const mesh of [this.cloud, this.lights]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }

  private readonly fitPicture = (renderer: THREE.WebGLRenderer): void => {
    this.pixels.value =
      renderer.getRenderTarget()?.height ??
      renderer.getDrawingBufferSize(this.bufferSize).y;
  };
}
