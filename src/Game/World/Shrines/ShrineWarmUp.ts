import * as THREE from 'three';
import { LAYERS } from '../../../Config/layers';
import { SHRINE_WARM_UP } from '../../../Config/shrines';
import type {
  CompiledProgram,
  Drawable,
  ShrineWarmUpSetup,
} from '../../../Types/warmUp';
import { allMeshes } from '../../Utils/allMeshes';
import { inSlices } from '../../Utils/inSlices';
import { nextFrame } from '../../Utils/nextFrame';
import { revealObject } from '../../Utils/revealObject';
import { visibleMeshes } from '../../Utils/visibleMeshes';

/**
 * Prepares a new hall behind the shrine loader in small pieces, so the
 * loader keeps moving and the first frame inside does not freeze. Pictures
 * are decoded off the main thread, which would otherwise stop at each one.
 */
export default class ShrineWarmUp {
  private readonly setup: ShrineWarmUpSetup;
  private readonly target: THREE.WebGLRenderTarget; // like the ones reflections are drawn into, the hall itself is drawn straight to the screen

  public constructor(setup: ShrineWarmUpSetup) {
    this.setup = setup;
    this.target = new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType,
    });
  }

  public async run(): Promise<void> {
    const { renderer, scene, camera, hall, guests, isStopped, onProgress } =
      this.setup;
    const { shaders, textures, draw, reflection } = SHRINE_WARM_UP.shares;
    const inside = allMeshes(hall.group);
    const objects = [
      ...new Set([
        ...visibleMeshes(scene),
        ...inside,
        ...guests.flatMap(allMeshes),
      ]),
    ];
    const targets = [this.target, null];
    try {
      for (const target of targets) await this.compile(objects, target);
      await this.waitForShaders();
      onProgress(shaders);
      await this.uploadTextures(objects);
      onProgress(shaders + textures);
      for (const target of targets) await this.drawParts(objects, target);
      onProgress(shaders + textures + draw);
      await hall.captureReflection(renderer, scene, isStopped);
      onProgress(shaders + textures + draw + reflection);
      if (isStopped()) return;
      hall.prepareRender(renderer, scene, camera);
      await nextFrame();
      if (!isStopped()) this.drawWhole(inside);
    } finally {
      this.target.dispose();
    }
  }

  private static texturesOf(
    objects: readonly Drawable[],
  ): ReadonlySet<THREE.Texture> {
    const textures = new Set<THREE.Texture>();
    for (const material of objects.flatMap((object) =>
      ShrineWarmUp.materialsOf(object),
    )) {
      const uniforms =
        material instanceof THREE.ShaderMaterial
          ? Object.values(material.uniforms).map(({ value }): unknown => value)
          : [];
      const values: readonly unknown[] = Object.values(material);
      for (const value of [...values, ...uniforms])
        if (ShrineWarmUp.isPicture(value)) textures.add(value);
    }
    return textures;
  }

  private static isPicture(value: unknown): value is THREE.Texture {
    return (
      value instanceof THREE.Texture &&
      !value.isRenderTargetTexture &&
      Boolean(value.image)
    );
  }

  private static async decode(
    texture: THREE.Texture,
  ): Promise<ImageBitmap | null> {
    const { image } = texture;
    if (!(image instanceof HTMLImageElement) || texture.flipY) return null;
    try {
      const response = await fetch(image.src);
      if (!response.ok) return null;
      return await createImageBitmap(await response.blob(), {
        premultiplyAlpha: 'none',
        colorSpaceConversion: 'none',
      });
    } catch {
      return null;
    }
  }

  private static materialsOf({
    material,
  }: Drawable): readonly THREE.Material[] {
    return Array.isArray(material) ? material : [material];
  }

  private static kindsOf(objects: readonly Drawable[]): readonly Drawable[] {
    const kinds = new Map<string, Drawable>();
    for (const object of objects) {
      const materials = ShrineWarmUp.materialsOf(object);
      const kind = [
        ...materials.map(({ uuid }) => uuid),
        object.type,
        object instanceof THREE.InstancedMesh,
        object.castShadow,
        object.receiveShadow,
      ].join();
      if (!kinds.has(kind)) kinds.set(kind, object);
    }
    return [...kinds.values()];
  }

  private async compile(
    objects: readonly Drawable[],
    target: THREE.WebGLRenderTarget | null,
  ): Promise<void> {
    const { renderer, scene, camera, isStopped } = this.setup;
    const { sliceMs } = SHRINE_WARM_UP;
    await inSlices(objects, { sliceMs, isStopped }, (object) => {
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.compile(object, camera, scene);
      renderer.setRenderTarget(previous);
    });
  }

  private async waitForShaders(): Promise<void> {
    const programs = (this.setup.renderer.info.programs ??
      []) as CompiledProgram[];
    while (
      !this.setup.isStopped() &&
      !programs.every((program) => program.isReady())
    )
      await nextFrame();
  }

  private async uploadTextures(objects: readonly Drawable[]): Promise<void> {
    const { renderer, isStopped } = this.setup;
    for (const texture of ShrineWarmUp.texturesOf(objects)) {
      if (this.isUploaded(texture)) continue;
      const { image } = texture;
      const decoded = await ShrineWarmUp.decode(texture);
      if (isStopped()) {
        decoded?.close();
        return;
      }
      if (decoded) texture.image = decoded;
      renderer.initTexture(texture);
      texture.image = image;
      decoded?.close();
      await nextFrame();
    }
  }

  private isUploaded(texture: THREE.Texture): boolean {
    const known = this.setup.renderer.properties.get(texture) as Record<
      string,
      unknown
    >;
    return known.__version === texture.version;
  }

  private async drawParts(
    objects: readonly Drawable[],
    target: THREE.WebGLRenderTarget | null,
  ): Promise<void> {
    const { scene, camera, isStopped } = this.setup;
    scene.traverse((object) => {
      if (object instanceof THREE.Light) object.layers.enable(LAYERS.warmUp);
    });
    const kinds = ShrineWarmUp.kindsOf(objects);
    const { sliceMs, partsPerFrame: perFrame } = SHRINE_WARM_UP;
    await inSlices(kinds, { sliceMs, perFrame, isStopped }, (object) => {
      const { mask } = camera.layers;
      const hide = revealObject(object);
      camera.layers.set(LAYERS.warmUp);
      this.drawTo(target);
      camera.layers.mask = mask;
      hide();
    });
  }

  private drawWhole(objects: readonly Drawable[]): void {
    const hides = objects.map((object) => revealObject(object));
    this.drawTo(null);
    for (const hide of hides.reverse()) hide();
  }

  private drawTo(target: THREE.WebGLRenderTarget | null): void {
    const { renderer, scene, camera } = this.setup;
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(previous);
  }
}
