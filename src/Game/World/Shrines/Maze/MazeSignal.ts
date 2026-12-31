import * as THREE from 'three';
import { MAZE } from '../../../../Config/maze';
import { SHRINE_RENDER_ORDER } from '../../../../Config/shrines';
import fragmentShader from '../../../../Shaders/Shrine/mazeSignal.frag';
import vertexShader from '../../../../Shaders/Shrine/mazeSignal.vert';
import type { MazeUniforms } from '../../../../Types/maze';
import { createMazeMaterial } from './mazeMaterial';

export default class MazeSignal {
  private static readonly STEPS = 120;
  private static readonly GONE = 1.9;

  private readonly uniforms: MazeUniforms;
  private readonly group: THREE.Group;
  private readonly parts: THREE.Mesh<
    THREE.PlaneGeometry,
    THREE.ShaderMaterial
  >[];

  public constructor(
    parent: THREE.Object3D,
    centre: THREE.Vector3,
    uniforms: MazeUniforms,
  ) {
    const { width, foot } = MAZE.signal;
    const gateWidth = MAZE.cell - MAZE.wallFoot;
    const path = MazeSignal.createPath(centre);
    const end = path.getPointAt(1);
    this.uniforms = uniforms;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.parts = [
      this.addPart(
        MazeSignal.createBand(path),
        new THREE.Vector2(width, path.getLength()),
        false,
      ),
      this.addPart(
        new THREE.PlaneGeometry(gateWidth, foot.depth)
          .rotateX(-Math.PI / 2)
          .translate(end.x, foot.lift, end.z + foot.depth / 2),
        new THREE.Vector2(gateWidth, foot.depth),
        true,
      ),
    ];
    parent.add(this.group);
  }

  public update(): void {
    this.group.visible = this.uniforms.uSignal.value < MazeSignal.GONE;
  }

  public destroy(): void {
    this.group.removeFromParent();
    for (const { geometry, material } of this.parts) {
      geometry.dispose();
      material.dispose();
    }
  }

  private static createPath(
    centre: THREE.Vector3,
  ): THREE.CurvePath<THREE.Vector3> {
    const { start, signal, cells, cell } = MAZE;
    const { bend, from } = signal;
    const gate = centre.z + (cells * cell) / 2;
    const beforeBend = new THREE.Vector3(centre.x + bend, 0, start.z);
    const afterBend = new THREE.Vector3(centre.x, 0, start.z - bend);
    const path = new THREE.CurvePath<THREE.Vector3>();
    path.add(
      new THREE.LineCurve3(
        new THREE.Vector3(start.x - from, 0, start.z),
        beforeBend,
      ),
    );
    path.add(
      new THREE.QuadraticBezierCurve3(
        beforeBend,
        new THREE.Vector3(centre.x, 0, start.z),
        afterBend,
      ),
    );
    path.add(
      new THREE.LineCurve3(afterBend, new THREE.Vector3(centre.x, 0, gate)),
    );
    return path;
  }

  private static createBand(
    path: THREE.CurvePath<THREE.Vector3>,
  ): THREE.PlaneGeometry {
    const { width, lift } = MAZE.signal;
    const band = new THREE.PlaneGeometry(1, 1, 1, MazeSignal.STEPS);
    const position = band.getAttribute('position');
    const uv = band.getAttribute('uv');
    const point = new THREE.Vector3();
    const way = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      path.getPointAt(uv.getY(i), point);
      path.getTangentAt(uv.getY(i), way);
      const off = (uv.getX(i) - 0.5) * width;
      position.setXYZ(i, point.x - way.z * off, lift, point.z + way.x * off);
    }
    band.computeBoundingSphere();
    return band;
  }

  private addPart(
    geometry: THREE.PlaneGeometry,
    size: THREE.Vector2,
    isFoot: boolean,
  ): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
    const mesh = new THREE.Mesh(
      geometry,
      createMazeMaterial({
        shared: this.uniforms,
        uniforms: {
          uBand: { value: size },
          uFoot: { value: isFoot ? 1 : 0 },
        },
        vertexShader,
        fragmentShader,
        side: THREE.DoubleSide,
      }),
    );
    mesh.renderOrder = SHRINE_RENDER_ORDER.mazeFloor;
    this.group.add(mesh);
    return mesh;
  }
}
