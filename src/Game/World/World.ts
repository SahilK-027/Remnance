import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Input from '../Core/Input';
import type Physics from '../Physics/Physics';
import Player from '../Player/Player';
import Lighting from './Lighting';
import HeightField from './Terrain/HeightField';
import Terrain from './Terrain/Terrain';

export default class World {
  private static readonly SKY_COLOR = 0x87ceeb; // placeholder until we add sky

  private readonly emptyFocus: THREE.Vector3; // camera and light target before the player exists
  private player: Player | null;

  public readonly scene: THREE.Scene;
  public readonly lighting: Lighting;
  public terrain: Terrain | null;
  public heightField: HeightField | null;

  public constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(World.SKY_COLOR);
    this.lighting = new Lighting(this.scene);
    this.emptyFocus = new THREE.Vector3();
    this.player = null;
    this.terrain = null;
    this.heightField = null;
  }

  public get focus(): THREE.Vector3 {
    return this.player?.position ?? this.emptyFocus;
  }

  public get darkness(): number {
    return this.player?.darkness ?? 0;
  }

  public load(
    heights: ArrayBuffer,
    playerModel: GLTF,
    physics: Physics,
    input: Input,
  ): void {
    this.heightField = new HeightField(heights);
    this.terrain = new Terrain(this.heightField);
    this.scene.add(this.terrain.group);

    const spawn = new THREE.Vector3(0, this.heightField.getHeight(0, 0), 0);
    this.player = new Player(
      this.scene,
      physics,
      this.heightField,
      input,
      playerModel,
      spawn,
    );
  }

  public fixedUpdate(cameraYaw: number, fixedDelta: number): void {
    this.player?.fixedUpdate(cameraYaw, fixedDelta);
  }

  public update(alpha: number, delta: number): void {
    this.player?.update(alpha, delta);
    this.lighting.update(this.focus);
    this.terrain?.update(this.focus);
  }

  public destroy(): void {
    this.player?.destroy();
    this.lighting.destroy();
    this.terrain?.destroy();
  }
}
