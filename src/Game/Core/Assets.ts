import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { Font, FontLoader } from 'three/addons/loaders/FontLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { ASSETS } from '../../Config/assets';
import type {
  AssetEvents,
  AssetId,
  AssetOf,
  AssetSource,
  AssetTypes,
} from '../../Types/assets';
import EventEmitter from './EventEmitter';

export default class Assets {
  private static readonly DRACO_PATH = '/decoders/draco/';
  private static readonly BASIS_PATH = '/decoders/basis/';
  private static readonly CUBE_FACES = ['px', 'nx', 'py', 'ny', 'pz', 'nz'];

  private readonly dracoLoader: DRACOLoader;
  private readonly ktx2Loader: KTX2Loader;
  private readonly modelLoader: GLTFLoader;
  private readonly textureLoader: THREE.TextureLoader;
  private readonly cubeTextureLoader: THREE.CubeTextureLoader;
  private readonly fontLoader: FontLoader;
  private readonly items: Map<AssetId, AssetTypes[keyof AssetTypes]>;
  private readonly requests: Map<AssetId, Promise<void>>; // in flight or done, failed ones are removed so they can be retried
  private assetsDestroyed: boolean;

  public readonly events: EventEmitter<AssetEvents>;

  public constructor(renderer: THREE.WebGLRenderer) {
    this.dracoLoader = new DRACOLoader();
    this.ktx2Loader = new KTX2Loader();
    this.modelLoader = new GLTFLoader();
    this.textureLoader = new THREE.TextureLoader();
    this.cubeTextureLoader = new THREE.CubeTextureLoader();
    this.fontLoader = new FontLoader();
    this.items = new Map();
    this.requests = new Map();
    this.assetsDestroyed = false;
    this.events = new EventEmitter();

    this.setLoaders(renderer);
  }

  public get loadedCount(): number {
    return this.items.size;
  }

  public get requestedCount(): number {
    return this.requests.size;
  }

  public has(id: AssetId): boolean {
    return this.items.has(id);
  }

  public loadedShare(ids: readonly AssetId[]): number {
    let loaded = 0;
    for (const id of ids) if (this.items.has(id)) loaded++;
    return ids.length > 0 ? loaded / ids.length : 1;
  }

  public get<Id extends AssetId>(id: Id): AssetOf<Id> {
    const item = this.items.get(id);
    if (!item) throw new Error(`Asset "${id}" is not loaded`);
    return item as AssetOf<Id>;
  }

  public async load(ids: readonly AssetId[]): Promise<void> {
    const results = await Promise.allSettled(ids.map((id) => this.request(id)));
    const errors = results.flatMap((result) =>
      result.status === 'rejected' ? [result.reason as unknown] : [],
    );
    if (errors.length > 0) throw new AggregateError(errors, 'Assets failed');
  }

  public release(id: AssetId): void {
    const item = this.items.get(id);
    if (item) this.dispose(item);
    this.items.delete(id);
    this.requests.delete(id);
  }

  public destroy(): void {
    this.assetsDestroyed = true;
    for (const item of this.items.values()) this.dispose(item);
    this.items.clear();
    this.requests.clear();
    this.events.destroy();
    this.dracoLoader.dispose();
    this.ktx2Loader.dispose();
  }

  private setLoaders(renderer: THREE.WebGLRenderer): void {
    this.dracoLoader.setDecoderPath(Assets.DRACO_PATH);
    this.ktx2Loader
      .setTranscoderPath(Assets.BASIS_PATH)
      .detectSupport(renderer);
    this.modelLoader.setDRACOLoader(this.dracoLoader);
    this.modelLoader.setKTX2Loader(this.ktx2Loader);
  }

  private request(id: AssetId): Promise<void> {
    const existing = this.requests.get(id);
    if (existing) return existing;

    const request = this.fetch(id).catch((cause: unknown) => {
      this.requests.delete(id);
      throw new Error(`Asset "${id}" failed to load`, { cause });
    });
    this.requests.set(id, request);
    return request;
  }

  private async fetch(id: AssetId): Promise<void> {
    const item = await this.loadSource(ASSETS[id]);
    if (this.assetsDestroyed) {
      this.dispose(item);
      return;
    }

    this.items.set(id, item);
    this.events.emit('progress', {
      loaded: this.items.size,
      total: this.requests.size,
    });
  }

  private loadSource(
    source: AssetSource,
  ): Promise<AssetTypes[keyof AssetTypes]> {
    switch (source.kind) {
      case 'model':
        return this.modelLoader.loadAsync(source.path);
      case 'texture':
        return this.loadTexture(source);
      case 'cubeTexture':
        return this.loadCubeTexture(source);
      case 'binary':
        return this.loadBinary(source);
      case 'image':
        return this.loadImage(source);
      case 'font':
        return this.fontLoader.loadAsync(source.path);
    }
  }

  private async loadTexture(source: AssetSource): Promise<THREE.Texture> {
    const loader = source.path.endsWith('.ktx2')
      ? this.ktx2Loader
      : this.textureLoader;
    const texture: THREE.Texture = await loader.loadAsync(source.path);
    texture.flipY = source.flipY ?? false;
    if (source.repeat) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
    }
    if (source.mirror) {
      texture.wrapS = THREE.MirroredRepeatWrapping;
      texture.wrapT = THREE.MirroredRepeatWrapping;
    }
    texture.colorSpace = source.colorSpace ?? THREE.NoColorSpace;
    return texture;
  }

  private async loadCubeTexture(
    source: AssetSource,
  ): Promise<THREE.CubeTexture> {
    const texture = await this.cubeTextureLoader.loadAsync(
      Assets.CUBE_FACES.map((face) => `${source.path}_${face}.webp`),
    );
    texture.colorSpace = source.colorSpace ?? THREE.NoColorSpace;
    return texture;
  }

  private async loadBinary(source: AssetSource): Promise<ArrayBuffer> {
    const { body, ok, status } = await fetch(source.path);
    if (!ok || !body) throw new Error(`HTTP ${String(status)}`);
    const unpacked = body.pipeThrough(new DecompressionStream('gzip'));
    return new Response(unpacked).arrayBuffer();
  }

  private async loadImage(source: AssetSource): Promise<ImageBitmap> {
    const response = await fetch(source.path);
    if (!response.ok) throw new Error(`HTTP ${String(response.status)}`);
    return createImageBitmap(await response.blob());
  }

  private dispose(item: AssetTypes[keyof AssetTypes]): void {
    if (item instanceof ArrayBuffer || item instanceof Font) return;
    if (item instanceof ImageBitmap) {
      item.close();
      return;
    }
    if (item instanceof THREE.Texture) item.dispose();
    else item.scene.traverse(this.disposeObject);
  }

  private readonly disposeObject = (object: THREE.Object3D): void => {
    if (!(object instanceof THREE.Mesh)) return;

    const mesh = object as THREE.Mesh;
    const { geometry, material } = mesh;
    geometry.dispose();
    if (mesh instanceof THREE.SkinnedMesh) mesh.skeleton.dispose();
    for (const entry of Array.isArray(material) ? material : [material]) {
      for (const value of Object.values(entry)) {
        if (value instanceof THREE.Texture) value.dispose();
      }
      entry.dispose();
    }
  };
}
