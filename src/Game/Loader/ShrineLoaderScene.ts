import * as THREE from 'three';
import type { Font } from 'three/addons/loaders/FontLoader.js';
import { SHRINE_LOADER, SHRINE_LOADER_TITLE } from '../../Config/loader';
import fullscreenVertex from '../../Shaders/Chunks/fullscreenQuad.vert';
import watercolorFragment from '../../Shaders/Loader/watercolor.frag';
import type {
  LoaderQualityConfig,
  ShrineLoaderEntry,
} from '../../Types/loader';
import type LoaderPointer from './LoaderPointer';
import LoaderTitle from './LoaderTitle';

export default class ShrineLoaderScene {
  private readonly quad: THREE.PlaneGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly time: THREE.IUniform<number>;
  private readonly resolution: THREE.IUniform<THREE.Vector2>;
  private readonly tint: THREE.IUniform<THREE.Vector3>; // shown tint, follows goal
  private readonly goal: THREE.Vector3;
  private readonly title: LoaderTitle;
  private width: number;
  private height: number;
  private cameraDistance: number; // px

  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;

  public constructor(
    wash: THREE.Texture,
    font: Font,
    entry: ShrineLoaderEntry,
    quality: LoaderQualityConfig,
  ) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 10, 4000);
    this.scene.add(this.camera);
    this.time = { value: 0 };
    this.resolution = { value: new THREE.Vector2(1, 1) };
    const [red, green, blue] = entry.tint;
    this.goal = new THREE.Vector3(red, green, blue).divideScalar(255);
    this.tint = { value: new THREE.Vector3() };
    this.width = 1;
    this.height = 1;
    this.cameraDistance = 1;
    wash.wrapS = THREE.MirroredRepeatWrapping;
    wash.wrapT = THREE.MirroredRepeatWrapping;
    wash.needsUpdate = true;
    this.quad = new THREE.PlaneGeometry(2, 2);
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uWash: { value: wash },
        uTime: this.time,
        uResolution: this.resolution,
        uTint: this.tint,
      },
      vertexShader: fullscreenVertex,
      fragmentShader: watercolorFragment,
      depthTest: false,
      depthWrite: false,
    });
    const background = new THREE.Mesh(this.quad, this.material);
    background.frustumCulled = false;
    background.renderOrder = -1;
    this.scene.add(background);
    this.title = new LoaderTitle(
      font,
      entry.name,
      SHRINE_LOADER_TITLE,
      quality.textDetail,
    );
    this.title.setTint(
      new THREE.Color().setRGB(
        this.goal.x,
        this.goal.y,
        this.goal.z,
        THREE.LinearSRGBColorSpace,
      ),
    );
    this.camera.add(this.title.group);
    this.scene.add(this.title.lights);
  }

  public update(
    time: number,
    revealTime: number,
    pointer: LoaderPointer,
    dpr: number,
  ): void {
    this.time.value = revealTime;
    this.resolution.value.set(
      Math.round(this.width * dpr),
      Math.round(this.height * dpr),
    );
    this.tint.value.lerp(this.goal, SHRINE_LOADER.tintFollow);
    this.title.update(
      time,
      pointer,
      this.width,
      this.height,
      this.cameraDistance,
    );
  }

  public resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    const { cameraDistance, cameraDistancePerHeight } = SHRINE_LOADER_TITLE;
    this.cameraDistance = cameraDistance + cameraDistancePerHeight * height;
    this.camera.aspect = width / height;
    this.camera.fov = THREE.MathUtils.radToDeg(
      2 * Math.atan(height / 2 / this.cameraDistance),
    );
    this.camera.far = this.cameraDistance * 4;
    this.camera.position.set(0, 0, this.cameraDistance);
    this.camera.updateProjectionMatrix();
  }

  public destroy(): void {
    this.title.destroy();
    this.material.dispose();
    this.quad.dispose();
  }
}
