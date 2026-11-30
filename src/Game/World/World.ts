import * as THREE from 'three';
import { FLOWERS } from '../../Config/flowers';
import { GROUND_COVER } from '../../Config/groundCover';
import { ROCKS } from '../../Config/rocks';
import { TREES } from '../../Config/trees';
import type { WorldEvents } from '../../Types/world';
import type Assets from '../Core/Assets';
import EventEmitter from '../Core/EventEmitter';
import type Physics from '../Core/Physics/Physics';
import Bushes from './Bushes/Bushes';
import Flowers from './Flowers/Flowers';
import Grass from './Grass/Grass';
import GroundCover from './GroundCover/GroundCover';
import Lighting from './Lighting';
import Lilies from './Lilies/Lilies';
import { parsePlacement } from './Placement/parsePlacement';
import Rocks from './Rocks/Rocks';
import HeightField from './Terrain/HeightField';
import Terrain from './Terrain/Terrain';
import ForestCover from './Trees/ForestCover';
import Trees from './Trees/Trees';

export default class World {
  private static readonly SKY_COLOR = 0x87ceeb; // placeholder until we add sky

  public readonly events: EventEmitter<WorldEvents>;
  public readonly scene: THREE.Scene;
  public readonly lighting: Lighting;
  public terrain: Terrain | null;
  public rocks: Rocks | null;
  public bushes: Bushes | null;
  public flowers: Flowers | null;
  public grass: Grass | null;
  public groundCover: GroundCover | null;
  public lilies: Lilies | null;
  public trees: Trees | null;
  public forestCover: ForestCover | null;
  public heightField: HeightField | null;

  public constructor() {
    this.events = new EventEmitter();
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(World.SKY_COLOR);
    this.lighting = new Lighting(this.scene);
    this.terrain = null;
    this.rocks = null;
    this.bushes = null;
    this.flowers = null;
    this.grass = null;
    this.groundCover = null;
    this.lilies = null;
    this.trees = null;
    this.forestCover = null;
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

    this.bushes = new Bushes({
      placement: parsePlacement(assets.get('bushPlacement')),
      clusters: parsePlacement(assets.get('bushClusters')),
      leaves: parsePlacement(assets.get('bushLeaves')),
      leafMask: assets.get('bushLeafMask'),
      variationMask: assets.get('terrainVariationMask'),
      lightDirection: this.lighting.keyDirection,
    });
    this.scene.add(this.bushes.mesh);

    this.flowers = new Flowers({
      types: FLOWERS.types.map((type) => ({
        model: assets.get(type.model),
        windStrengthMult: type.windStrengthMult,
      })),
      placement: parsePlacement(assets.get('flowerPlacement')),
      clusters: parsePlacement(assets.get('flowerClusters')),
    });
    this.scene.add(this.flowers.group);

    this.lilies = new Lilies({
      padModel: assets.get('lilyPadModel'),
      flowerModel: assets.get('lilyFlowerModel'),
      padPlacement: parsePlacement(assets.get('lilyPadPlacement')),
      flowerPlacement: parsePlacement(assets.get('lilyFlowerPlacement')),
      clusters: parsePlacement(assets.get('lilyPadClusters')),
    });
    this.scene.add(this.lilies.group);

    this.trees = new Trees({
      types: TREES.types.map((type) => ({
        levels: type.models.map((model) => ({
          model: assets.get(model),
          texture: type.texture ? assets.get(type.texture) : null,
          leafEmitter: type.leafEmitter,
        })),
        windStrengthMult: type.windStrengthMult,
        colliderWidth: type.colliderWidth,
      })),
      placement: parsePlacement(assets.get('treePlacement')),
      clusters: parsePlacement(assets.get('treeClusters')),
      physics,
    });
    this.scene.add(this.trees.group);
    this.forestCover = new ForestCover(assets.get('forestCover'));

    this.grass = new Grass({
      distribution:
        parsePlacement(assets.get('grassDistribution')).types[0] ??
        new Float32Array(),
      heights: this.heightField.vertexHeights,
      heightSize: this.heightField.size,
      noiseHeight: assets.get('grassNoiseHeight'),
      noiseNormal: assets.get('grassNoiseNormal'),
      forestCover: this.forestCover.texture,
    });
    this.scene.add(this.grass.group);

    this.groundCover = new GroundCover({
      models: {
        daisy: assets.get(GROUND_COVER.kinds.daisy.model),
        carpet: assets.get(GROUND_COVER.kinds.carpet.model),
        herb: assets.get(GROUND_COVER.kinds.herb.model),
        leafy: assets.get(GROUND_COVER.kinds.leafy.model),
        fern: assets.get(GROUND_COVER.kinds.fern.model),
      },
      placement: parsePlacement(assets.get('groundCoverPlacement')),
      grassUniforms: this.grass.uniforms,
      forestCover: this.forestCover.data,
      forestCoverSize: this.forestCover.size,
    });
    this.scene.add(this.groundCover.group);
    this.events.emit('loaded');
  }

  public update(
    focus: THREE.Vector3,
    camera: THREE.Camera,
    delta: number,
  ): void {
    this.lighting.update(focus);
    this.terrain?.update(focus);
    this.rocks?.update(focus);
    this.bushes?.update(focus, delta);
    this.flowers?.update(focus, delta);
    this.lilies?.update(focus, delta);
    this.trees?.update(focus, camera, delta);
    this.grass?.update(focus, camera, delta);
    if (this.grass)
      this.groundCover?.update(delta, this.grass.params.useForestCover);
  }

  public prepareRender(renderer: THREE.WebGLRenderer): void {
    this.grass?.prepareRender(renderer);
  }

  public destroy(): void {
    this.lighting.destroy();
    this.terrain?.destroy();
    this.rocks?.destroy();
    this.bushes?.destroy();
    this.flowers?.destroy();
    this.lilies?.destroy();
    this.trees?.destroy();
    this.grass?.destroy();
    this.groundCover?.destroy();
    this.forestCover?.destroy();
    this.events.destroy();
  }
}
