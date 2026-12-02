import * as THREE from 'three';

export default class HuntRing {
  private static readonly LIFT = 0.9; // m above the prey's feet
  private static readonly RENDER_ORDER = 999;

  private readonly sprite: THREE.Sprite;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly size: number; // times the screen height

  public constructor(
    parent: THREE.Object3D,
    texture: THREE.Texture,
    camera: THREE.PerspectiveCamera,
    size: number,
  ) {
    this.camera = camera;
    this.size = size;
    this.sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: texture,
        sizeAttenuation: false,
        depthTest: false,
        depthWrite: false,
        transparent: true,
        fog: false,
      }),
    );
    this.sprite.renderOrder = HuntRing.RENDER_ORDER;
    this.sprite.frustumCulled = false;
    this.sprite.visible = false;
    parent.add(this.sprite);
  }

  public get object(): THREE.Object3D {
    return this.sprite;
  }

  public show(x: number, y: number, z: number): void {
    const scale =
      this.size * 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
    this.sprite.scale.setScalar(scale);
    this.sprite.position.set(x, y + HuntRing.LIFT, z);
    this.sprite.visible = true;
  }

  public hide(): void {
    this.sprite.visible = false;
  }

  public destroy(): void {
    this.sprite.removeFromParent();
    this.sprite.material.dispose();
  }
}
