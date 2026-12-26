import type * as THREE from 'three';
import { LAYERS } from '../../Config/layers';
import type {
  DrawCall,
  DrawFilter,
  DrawPass,
  DrawTriangles,
} from '../../Types/perfAudit';

export default class DrawMeter {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly partOf: (object: THREE.Object3D) => string;
  private readonly drawDirect: DrawCall;

  public readonly triangles: Map<string, DrawTriangles>; // summed over every frame since start
  public hides: DrawFilter | null;

  public constructor(
    renderer: THREE.WebGLRenderer,
    partOf: (object: THREE.Object3D) => string,
  ) {
    this.renderer = renderer;
    this.partOf = partOf;
    this.drawDirect = renderer.renderBufferDirect.bind(renderer) as DrawCall;
    this.triangles = new Map();
    this.hides = null;
  }

  public start(): void {
    this.triangles.clear();
    this.hides = null;
    this.renderer.renderBufferDirect = this.draw;
  }

  public stop(): void {
    this.hides = null;
    this.renderer.renderBufferDirect = this.drawDirect;
  }

  private readonly draw: DrawCall = (
    camera,
    scene,
    geometry,
    material,
    object,
    group,
  ): void => {
    const part = this.partOf(object);
    const pass = DrawMeter.passOf(camera, scene);
    if (this.hides?.({ part, pass })) return;

    const { render } = this.renderer.info;
    const before = render.triangles;
    this.drawDirect(camera, scene, geometry, material, object, group);
    let sums = this.triangles.get(part);
    if (!sums) {
      sums = { screen: 0, shadow: 0, mirror: 0 };
      this.triangles.set(part, sums);
    }
    sums[pass] += render.triangles - before;
  };

  private static passOf(
    camera: THREE.Camera,
    scene: THREE.Scene | null,
  ): DrawPass {
    if (scene === null) return 'shadow';
    return camera.layers.isEnabled(LAYERS.reflection) ? 'mirror' : 'screen';
  }
}
