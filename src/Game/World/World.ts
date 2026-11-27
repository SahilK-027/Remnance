import * as THREE from 'three';
import { ROCKS } from '../../Config/rocks';
import type { WorldEvents } from '../../Types/world';
import type Assets from '../Core/Assets';
import EventEmitter from '../Core/EventEmitter';
import type Physics from '../Core/Physics/Physics';
import Lighting from './Lighting';
import { parsePlacement } from './Placement/parsePlacement';
import Rocks from './Rocks/Rocks';
import HeightField from './Terrain/HeightField';
import Terrain from './Terrain/Terrain';

export default class World {
  private static readonly SKY_COLOR = 0x87ceeb; // placeholder until we add sky

  public readonly events: EventEmitter<WorldEvents>;
  public readonly scene: THREE.Scene;
  public readonly lighting: Lighting;
  public terrain: Terrain | null;
  public rocks: Rocks | null;
  public heightField: HeightField | null;

  public constructor() {
    this.events = new EventEmitter();
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(World.SKY_COLOR);
    this.lighting = new Lighting(this.scene);
    this.terrain = null;
    this.rocks = null;
    this.heightField = null;
  }

  public load(assets: Assets, physics: Physics): void {
    this.heightField = new HeightField(assets.get('terrainHeights'));
    this.terrain = new Terrain(this.heightField);
    this.scene.add(this.terrain.group);

    this.rocks = new Rocks({
      models: ROCKS.models.map((id) => assets.get(id)),
      texture: assets.get('rockTexture'),
      placement: parsePlacement(assets.get('rockPlacement')),
      physics,
    });
    this.scene.add(this.rocks.group);
    this.events.emit('loaded');
  }

  public update(focus: THREE.Vector3): void {
    this.lighting.update(focus);
    this.terrain?.update(focus);
    this.rocks?.update(focus);
  }

  public destroy(): void {
    this.lighting.destroy();
    this.terrain?.destroy();
    this.rocks?.destroy();
    this.events.destroy();
  }
}
