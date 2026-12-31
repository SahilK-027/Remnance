import * as THREE from 'three';
import { BONES } from '../../Config/bones';
import { CHESTS } from '../../Config/chests';
import { FIRE } from '../../Config/fire';
import { FLOWERS } from '../../Config/flowers';
import { FOG } from '../../Config/fog';
import { GRASS } from '../../Config/grass';
import { GROUND_COVER } from '../../Config/groundCover';
import { MASKS } from '../../Config/masks';
import { PLAYER } from '../../Config/player';
import { ROCKS } from '../../Config/rocks';
import { SAVE_DEFAULTS } from '../../Config/save';
import { SHALLOWS } from '../../Config/shallows';
import { SHRINES } from '../../Config/shrines';
import { SPRING_PADS } from '../../Config/springPads';
import { TERRAIN } from '../../Config/terrain';
import { TREES } from '../../Config/trees';
import { VILLAGES } from '../../Config/villages';
import { WATER } from '../../Config/water';
import type { NavAvoid, NavPoint } from '../../Types/navigation';
import type { RayHit } from '../../Types/physics';
import type { PlacementSet } from '../../Types/placement';
import type { FoliageReachConfig } from '../../Types/quality';
import type { TimeSave } from '../../Types/save';
import type { SeasonLook } from '../../Types/seasons';
import type { ShrineHaze } from '../../Types/shrines';
import type { BurntThings, VillageModels, Walker } from '../../Types/villages';
import type {
  RainbowSave,
  WeatherFrame,
  WeatherPlayer,
} from '../../Types/weather';
import type { WorldEvents } from '../../Types/world';
import type Assets from '../Core/Assets';
import EventEmitter from '../Core/EventEmitter';
import Physics from '../Core/Physics/Physics';
import PetGround from '../Entities/Pets/PetGround';
import NavGrid from '../Sim/Navigation/NavGrid';
import Regions from '../Sim/Regions/Regions';
import Bones from './Bones/Bones';
import Bushes from './Bushes/Bushes';
import { parsePackedLeaves } from './Bushes/packedLeaves';
import BurnMap from './Fire/BurnMap';
import Scorches from './Fire/Scorches';
import WildFire from './Fire/WildFire';
import FloatingRocks from './FloatingRocks/FloatingRocks';
import Flowers from './Flowers/Flowers';
import Fog from './Fog/Fog';
import Grass from './Grass/Grass';
import GroundCover from './GroundCover/GroundCover';
import Butterflies from './Insects/Butterflies';
import Fireflies from './Insects/Fireflies';
import Lighting from './Lighting';
import Lilies from './Lilies/Lilies';
import Mountains from './Mountains/Mountains';
import InstanceView from './Placement/InstanceView';
import { parsePlacement } from './Placement/parsePlacement';
import RegionBorders from './Regions/RegionBorders';
import Rocks from './Rocks/Rocks';
import Aurora from './Seasons/Aurora';
import BloodMoon from './Seasons/BloodMoon';
import Calendar from './Seasons/Calendar';
import Seasons from './Seasons/Seasons';
import Shallows from './Shallows/Shallows';
import Shrines from './Shrines/Shrines';
import DayNight from './Sky/DayNight';
import Sky from './Sky/Sky';
import SnowLight from './Snow/SnowLight';
import SnowMounds from './Snow/SnowMounds';
import Spires from './Spires/Spires';
import { addSpireBushes, addSpireFlowers } from './Spires/spirePlants';
import HeightField from './Terrain/HeightField';
import Terrain from './Terrain/Terrain';
import TerrainMaterial from './Terrain/TerrainMaterial';
import SandPrints from './Trails/SandPrints';
import SnowCover from './Trails/SnowCover';
import ForestCover from './Trees/ForestCover';
import TreeCrowns from './Trees/TreeCrowns';
import Trees from './Trees/Trees';
import { houseKeepOuts } from './Villages/houseKeepOuts';
import VillageFloors from './Villages/VillageFloors';
import Villages from './Villages/Villages';
import PoolWater from './Water/PoolWater';
import SeaMap from './Water/SeaMap';
import SeaWaves from './Water/SeaWaves';
import Water from './Water/Water';
import Weather from './Weather/Weather';
import Wind from './Wind/Wind';
import WindLines from './WindLines/WindLines';
import YutaCamp from './YutaCamp/YutaCamp';

export default class World {
  private static readonly DOWN = new THREE.Vector3(0, -1, 0);
  private static readonly SKY_HEIGHT = 200;

  private readonly perchRay: THREE.Raycaster;
  private readonly sightHit: RayHit;
  private readonly perchOrigin: THREE.Vector3;
  private readonly outside: THREE.Object3D[];
  private readonly instanceView: InstanceView;
  private readonly weatherFrame: {
    -readonly [Key in keyof WeatherFrame]: WeatherFrame[Key];
  };
  private readonly burnMap: BurnMap;
  private readonly scorches: Scorches;
  private burnt: BurntThings; // from the save, the villages may load later
  private savedRainbows: RainbowSave | null;
  private viewHeight: number;
  private viewDpr: number;
  private boneCells: Uint32Array; // nav cells under the skeletons
  private floors: VillageFloors | null;
  private seaMap: SeaMap | null;
  private ground: PetGround | null;
  private springPads: readonly NavPoint[];
  private overlook: THREE.Vector3 | null; // while set, scenery loads around this spot instead of the player
  private readonly celestial: {
    moonNight: number;
    bloodMoon: boolean;
    bloodStars: boolean;
    aurora: number;
  };

  public readonly events: EventEmitter<WorldEvents>;
  public readonly scene: THREE.Scene;
  public readonly lighting: Lighting;
  public readonly dayNight: DayNight;
  public readonly fog: Fog;
  public readonly wind: Wind;
  public readonly calendar: Calendar;
  public readonly seasons: Seasons;
  public readonly bloodMoon: BloodMoon;
  public readonly aurora: Aurora;
  public sky: Sky | null;
  public terrain: Terrain | null;
  public terrainMaterial: TerrainMaterial | null;
  public rocks: Rocks | null;
  public bones: Bones | null;
  public yutaCamp: YutaCamp | null;
  public villages: Villages | null;
  public spires: Spires | null;
  public floatingRocks: FloatingRocks | null;
  public mountains: Mountains | null;
  public bushes: Bushes | null;
  public flowers: Flowers | null;
  public butterflies: Butterflies | null;
  public fireflies: Fireflies | null;
  public grass: Grass | null;
  public groundCover: GroundCover | null;
  public lilies: Lilies | null;
  public shallows: Shallows | null;
  public windLines: WindLines | null;
  public sandPrints: SandPrints | null;
  public snowCover: SnowCover | null;
  public trees: Trees | null;
  public wildFire: WildFire | null;
  public forestCover: ForestCover | null;
  public heightField: HeightField | null;
  public navGrid: NavGrid | null;
  public regions: Regions | null;
  public borders: RegionBorders | null;
  public seaWaves: SeaWaves | null;
  public water: Water | null;
  public poolWater: PoolWater | null; // the ruins basin, or a shrine's pool while she is inside
  public shrines: Shrines | null;
  public weather: Weather | null;
  public isFrozen: boolean; // photo mode holds time still, so ripples must not age
  public isClockHeld: boolean; // the hour stands still until play begins

  public constructor() {
    this.events = new EventEmitter();
    this.outside = [];
    this.instanceView = new InstanceView();
    this.burnMap = new BurnMap();
    this.scorches = new Scorches();
    this.burnt = SAVE_DEFAULTS.villages.burnt;
    this.scene = new THREE.Scene();
    this.lighting = new Lighting(this.scene);
    this.dayNight = new DayNight();
    this.fog = new Fog();
    this.wind = new Wind();
    this.calendar = new Calendar();
    this.seasons = new Seasons(this.calendar);
    this.bloodMoon = new BloodMoon(this.calendar, this.dayNight);
    this.aurora = new Aurora(this.calendar, this.dayNight);
    this.setSeasons();
    this.celestial = {
      moonNight: 0,
      bloodMoon: false,
      bloodStars: false,
      aurora: 0,
    };
    this.scene.fog = this.fog.fog;
    this.sky = null;
    this.terrain = null;
    this.terrainMaterial = null;
    this.rocks = null;
    this.bones = null;
    this.perchRay = new THREE.Raycaster();
    this.sightHit = Physics.createRayHit();
    this.perchOrigin = new THREE.Vector3();
    this.spires = null;
    this.floatingRocks = null;
    this.mountains = null;
    this.bushes = null;
    this.flowers = null;
    this.butterflies = null;
    this.fireflies = null;
    this.grass = null;
    this.groundCover = null;
    this.lilies = null;
    this.shallows = null;
    this.windLines = null;
    this.sandPrints = null;
    this.snowCover = null;
    this.trees = null;
    this.overlook = null;
    this.wildFire = null;
    this.forestCover = null;
    this.heightField = null;
    this.navGrid = null;
    this.boneCells = new Uint32Array();
    this.springPads = [];
    this.regions = null;
    this.borders = null;
    this.seaWaves = null;
    this.seaMap = null;
    this.water = null;
    this.poolWater = null;
    this.weather = null;
    this.shrines = null;
    this.yutaCamp = null;
    this.villages = null;
    this.floors = null;
    this.ground = null;
    this.savedRainbows = null;
    this.isFrozen = false;
    this.isClockHeld = true;
    this.viewHeight = 1;
    this.viewDpr = 1;
    this.weatherFrame = {
      focus: new THREE.Vector3(),
      camera: new THREE.PerspectiveCamera(),
      preset: this.dayNight.current,
      fogColor: this.fog.fog.color,
      hour: 0,
      delta: 0,
    };
  }

  public get petGround(): PetGround {
    const { floors, heightField } = this;
    if (!floors || !heightField) throw new Error('Pets need the loaded floors');
    this.ground ??= new PetGround(heightField, floors);
    return this.ground;
  }

  public get mountKeepOuts(): readonly NavAvoid[] {
    const radius = SPRING_PADS.mountRadius;
    return [
      ...(this.shrines?.obstacles ?? []),
      ...this.springPads.map(({ x, z }) => ({ x, z, radius })),
      ...houseKeepOuts(),
    ];
  }

  public blockProps(
    grid: NavGrid,
    walker: Walker,
    isCloseToShrines = false,
  ): void {
    if (this.spires) grid.block(this.spires.navCells(grid));
    grid.block(this.boneCells);
    if (this.floors) grid.block(this.floors.navCells(grid, walker));
    if (this.shrines && isCloseToShrines)
      grid.block(this.shrines.navCells(grid));
    for (const { x, z, radius } of this.shrines?.obstacles ?? [])
      grid.blockRound(x, z, radius);
    for (const { x, z } of this.springPads)
      grid.addProp(x, z, SPRING_PADS.navRadius);
    for (const { x, z, radius } of this.yutaCamp?.obstacles ?? [])
      grid.blockRound(x, z, radius);
    for (const { x, z, perched } of CHESTS.spots)
      if (!perched) grid.addProp(x, z, CHESTS.navRadius);
  }

  public blockForMounts(grid: NavGrid): void {
    if (this.floors) grid.block(this.floors.navCells(grid, 'mount'));
    const margin = SPRING_PADS.mountMargin;
    for (const { x, z, radius } of this.shrines?.obstacles ?? [])
      grid.blockRound(x, z, radius + SHRINES.routeMargin);
    for (const { x, z } of this.springPads)
      grid.blockRound(x, z, SPRING_PADS.navRadius + margin);
    for (const { x, z, perched } of CHESTS.spots)
      if (!perched) grid.blockRound(x, z, CHESTS.navRadius + margin);
    for (const { x, z, radius } of houseKeepOuts())
      grid.blockRound(x, z, radius);
  }

  public load(
    assets: Assets,
    physics: Physics,
    foliage: FoliageReachConfig,
  ): void {
    this.heightField = new HeightField(assets.get('terrainHeights'));
    const heightField = this.heightField;
    this.navGrid = new NavGrid(assets.get('navGrid'), (x, z) =>
      heightField.getHeight(x, z),
    );
    this.regions = new Regions(assets.get('regions'));
    this.forestCover = new ForestCover(assets.get('forestCover'));
    this.fog.setForestCover(this.forestCover.texture);
    this.lighting.setEnvironment(assets.get('environmentMap'));

    this.sky = new Sky({
      moonTexture: assets.get('moonAlpha'),
      moonBloodTexture: assets.get('moonBloodAlpha'),
      cloudNoise: assets.get('skyCloudsNoise'),
    });
    this.addOutside(this.sky.group);

    this.floors = new VillageFloors(assets.get('villageFloors'));
    this.grass = new Grass({
      distribution:
        parsePlacement(assets.get('grassDistribution')).types[0] ??
        new Float32Array(),
      heights: this.heightField.vertexHeights,
      heightSize: this.heightField.size,
      noiseHeight: assets.get('grassNoiseHeight'),
      noiseNormal: assets.get('grassNoiseNormal'),
      forestCover: this.forestCover.texture,
      snowNoise: assets.get('perlinNoise'),
      burn: this.burnMap.uniforms,
      floors: this.floors,
      reach: foliage,
    });

    this.seaMap = new SeaMap(assets.get('seaMap'));
    this.seaWaves = new SeaWaves({
      foamWeb: assets.get('foamWeb'),
      noise: assets.get('perlinNoise'),
    });
    this.terrainMaterial = new TerrainMaterial({
      sea: this.seaWaves.uniforms,
      grassUniforms: this.grass.uniforms,
      cliffAlbedo: assets.get('cliffAlbedo'),
      cliffNormal: assets.get('cliffNormal'),
      cliffAo: assets.get('cliffAo'),
      sandAlbedo: assets.get('sandAlbedo'),
      sandNormal: assets.get('sandNormal'),
      sandAo: assets.get('sandAo'),
      shoreDistance: assets.get('terrainShoreDistance'),
      cliffs: this.seaMap.cliffs,
      mounds: new SnowMounds(assets.get('snowMounds')).slopes,
    });
    this.terrain = new Terrain(this.heightField, this.terrainMaterial.material);
    this.addOutside(this.terrain.group);

    this.water = new Water({
      sea: this.seaWaves.uniforms,
      seaMap: this.seaMap.texture,
      noise: assets.get('perlinNoise'),
      foamNoise: assets.get('foamNoise'),
      foamWeb: assets.get('foamWeb'),
      heights: this.grass.uniforms.uBakedHeightMap?.value as THREE.Texture,
      heightSize: this.heightField.size,
      time: this.terrainMaterial.uniforms.uBedTime as THREE.IUniform<number>,
      skyColor: this.fog.uniforms.uFogSkyColor?.value as THREE.Color,
      horizonColor: this.fog.uniforms.uFogHorizonColor?.value as THREE.Color,
      reflection: {
        scene: this.scene,
        heights: this.heightField.vertexHeights,
        heightSize: this.heightField.size,
        starsOpacity: this.sky.stars.uniforms.uStarsOpacity,
        fogViewInverse: this.fog.uniforms.uFogViewInverse
          ?.value as THREE.Matrix4,
        horizonColor: this.fog.uniforms.uFogHorizonColor?.value as THREE.Color,
      },
    });
    this.poolWater = new PoolWater(this.water, {
      noise: assets.get('foamNoise'),
      web: assets.get('foamWeb'),
    });
    this.addOutside(this.poolWater.mesh);
    this.scene.add(this.poolWater.foam.group, this.poolWater.spray.mesh);
    this.addOutside(
      this.water.mesh,
      this.water.toonRipples.mesh,
      this.water.veil.mesh,
      this.water.spray.mesh,
      this.water.foam.group,
    );
    this.water.reflection.tag(this.sky.mesh);
    this.water.reflection.tag(this.sky.clouds.mesh);
    this.water.reflection.tagOnly(this.terrain.mirrorMesh);
    this.addOutside(this.terrain.mirrorMesh);

    this.spires = new Spires({
      model: assets.get('spireModel'),
      heightField: this.heightField,
      look: FloatingRocks.lookFrom(this.terrainMaterial.uniforms),
      physics,
    });
    this.addOutside(this.spires.group);
    this.water.reflection.tag(this.spires.group);

    this.floatingRocks = new FloatingRocks({
      model: assets.get('floatingRocksModel'),
      collider: assets.get('floatingRocksCollider'),
      texture: assets.get('floatingRocksTexture'),
      look: FloatingRocks.lookFrom(this.terrainMaterial.uniforms),
      physics,
    });
    this.addOutside(this.floatingRocks.group);
    this.water.reflection.tag(this.floatingRocks.group);

    this.rocks = new Rocks({
      models: ROCKS.models.map((id) => assets.get(id)),
      texture: assets.get('rockTexture'),
      mossPaint: assets.get('rockMossPaint'),
      paintDark: this.terrainMaterial.uniforms
        .uPaintColor1 as THREE.IUniform<THREE.Color>,
      paintLight: this.terrainMaterial.uniforms
        .uPaintColor2 as THREE.IUniform<THREE.Color>,
      placement: parsePlacement(assets.get('rockPlacement')),
      physics,
      heightField: this.heightField,
    });
    this.addOutside(this.rocks.group);

    this.bones = new Bones({
      skeletons: BONES.skeletons.map((skeleton) => ({
        model: assets.get(skeleton.model),
        collider: assets.get(skeleton.collider),
      })),
      placement: parsePlacement(assets.get('bonesPlacement')),
      physics,
      ivy: assets.get('villageIvy'),
    });
    this.addOutside(this.bones.group);
    this.boneCells = new Uint32Array(assets.get('bonesNavCells'));

    this.shrines = new Shrines({
      models: SHRINES.sites.map((site) => assets.get(site.model)),
      placement:
        parsePlacement(assets.get('shrinePlacement')).types[0] ??
        new Float32Array(),
      heightField: this.heightField,
      physics,
    });
    this.shrines.resize(this.viewHeight, this.viewDpr);
    this.addOutside(this.shrines.group);
    this.grass.setShrines(this.shrines.positions);

    this.yutaCamp = new YutaCamp({
      scene: this.scene,
      noise: assets.get('perlinNoise'),
      heightField: this.heightField,
      physics,
    });
    this.addOutside(this.yutaCamp.group);
    this.villages = new Villages({
      floors: this.floors,
      heightField: this.heightField,
      physics,
      ground: this.terrainMaterial.material,
      timing: this.dayNight.timing,
      scorch: this.scorches.uniforms,
    });
    this.addOutside(this.villages.group);
    const [{ model }] = VILLAGES.sites;
    if (assets.has(model)) this.furnishVillages(assets);
    this.springPads = World.padSpots(
      parsePlacement(assets.get('springPadPlacement')),
    );
    this.blockProps(this.navGrid, 'wild');
    this.grass.setClearings(
      new Float32Array([...this.yutaCamp.clearings, ...World.maskSpots()]),
    );
    this.water.reflection.tag(this.rocks.group);

    this.mountains = new Mountains({
      model: assets.get('mountainsModel'),
      noise: assets.get('mountainNoise'),
    });
    this.addOutside(this.mountains.group);
    this.water.reflection.tag(this.mountains.group);

    const spirePlants = this.spires.plantSpots(
      CHESTS.spots.filter((spot) => spot.perched),
    );
    this.bushes = new Bushes({
      ...addSpireBushes(
        {
          placement: parsePlacement(assets.get('bushPlacement')),
          clusters: parsePlacement(assets.get('bushClusters')),
        },
        parsePackedLeaves(assets.get('bushLeaves')),
        spirePlants,
      ),
      burn: this.burnMap.uniforms,
      leafMask: assets.get('bushLeafMask'),
      variationMask: assets.get('terrainVariationMask'),
      lightDirection: this.lighting.keyDirection,
    });
    this.addOutside(this.bushes.mesh);

    this.flowers = new Flowers({
      burn: this.burnMap.uniforms,
      types: FLOWERS.types.map((type) => ({
        model: assets.get(type.model),
        windStrengthMult: type.windStrengthMult,
      })),
      ...addSpireFlowers(
        {
          placement: parsePlacement(assets.get('flowerPlacement')),
          clusters: parsePlacement(assets.get('flowerClusters')),
        },
        spirePlants,
      ),
    });
    this.addOutside(this.flowers.group);

    this.butterflies = new Butterflies({
      model: assets.get('butterflyModel'),
      placement: parsePlacement(assets.get('butterflyPlacement')),
      clusters: parsePlacement(assets.get('flowerClusters')),
    });
    this.addOutside(this.butterflies.mesh);

    this.fireflies = new Fireflies({
      model: assets.get('fireflyModel'),
      placement: parsePlacement(assets.get('fireflyPlacement')),
      clusters: parsePlacement(assets.get('flowerClusters')),
      timing: this.dayNight.timing,
    });
    this.addOutside(this.fireflies.mesh);

    this.lilies = new Lilies({
      padModel: assets.get('lilyPadModel'),
      flowerModel: assets.get('lilyFlowerModel'),
      padPlacement: parsePlacement(assets.get('lilyPadPlacement')),
      flowerPlacement: parsePlacement(assets.get('lilyFlowerPlacement')),
      clusters: parsePlacement(assets.get('lilyPadClusters')),
    });
    this.addOutside(this.lilies.group);
    this.water.waterline.attachUnderwater(this.lilies.padMesh);
    this.water.waterline.attachUnderwater(this.lilies.flowerMesh);

    this.shallows = new Shallows({
      stoneModels: SHALLOWS.stoneModels.map((id) => assets.get(id)),
      rockTexture: assets.get('rockTexture'),
      weedsModel: assets.get('weedsModel'),
      stonePlacement: parsePlacement(assets.get('shallowStonePlacement')),
      weedPlacement: parsePlacement(assets.get('shallowWeedPlacement')),
      waterTime: this.terrainMaterial.uniforms
        .uBedTime as THREE.IUniform<number>,
      physics,
      heightField: this.heightField,
    });
    this.addOutside(this.shallows.group);
    for (const mask of [
      ...this.lilies.rippleMasks,
      ...this.shallows.rippleMasks,
    ]) {
      this.water.toonRipples.addMask(mask);
    }
    this.water.waterline.attachUnderwater(this.shallows.stones);
    this.water.waterline.attachUnderwater(this.shallows.weeds);

    this.windLines = new WindLines(this.wind, this.heightField);
    this.addOutside(this.windLines.group);

    this.sandPrints = new SandPrints({
      heightField: this.heightField,
      terrainUniforms: {
        ...this.grass.uniforms,
        ...this.terrainMaterial.uniforms,
      },
    });
    const { floors } = this;
    this.snowCover = new SnowCover({
      heightField: this.heightField,
      heights: this.grass.uniforms.uBakedHeightMap?.value as THREE.Texture,
      heightSize: this.heightField.size,
      terrainSize: TERRAIN.width,
      noise: assets.get('perlinNoise'),
      albedo: assets.get('snowAlbedo'),
      normal: assets.get('snowNormal'),
      ao: assets.get('snowAo'),
      snowMask: this.grass.uniforms.uSnowMask as THREE.IUniform<THREE.Vector2>,
      floors: this.floors.uniforms,
      isFloor: (x, z) => floors.covers(x, z),
    });
    this.addOutside(this.sandPrints.mesh, this.snowCover.mesh);

    const snowLight = new SnowLight({
      shoreMap: this.terrainMaterial.uniforms
        .uShoreMap as THREE.IUniform<THREE.Texture>,
      winter: this.grass.uniforms.uSnowGrass as THREE.IUniform<number>,
    });
    snowLight.attach(this.terrainMaterial.material, 'ground');
    snowLight.attach(this.snowCover.material, 'cover');
    snowLight.attach(this.grass.material, 'grass');

    const treeClusters = parsePlacement(assets.get('treeClusters'));
    const crowns = new TreeCrowns({
      crowns: parsePlacement(assets.get('treeCrowns')),
      leaves: parsePackedLeaves(assets.get('treeCrownLeaves')),
      clusterCount:
        (treeClusters.types[0]?.length ?? 0) / treeClusters.fieldCount,
      leafMaterial: this.bushes.leafMaterial,
    });
    this.trees = new Trees({
      types: TREES.types.map((type) => ({
        levels: type.models.map((model) => ({
          model: assets.get(model),
          textures: type.textures
            ? {
                spring: assets.get(type.textures.spring),
                rain: assets.get(type.textures.rain),
                autumn: assets.get(type.textures.autumn),
                winter: assets.get(type.textures.winter),
              }
            : null,
          bark: type.bark
            ? {
                spring: assets.get(type.bark.spring),
                rain: assets.get(type.bark.rain),
                autumn: assets.get(type.bark.autumn),
                winter: assets.get(type.bark.winter),
              }
            : null,
          tone: type.tone
            ? {
                texture: assets.get(type.tone.texture),
                seasons: type.tone.seasons,
              }
            : null,
          leafEmitter: type.leafEmitter,
        })),
        bends: type.bends ? parsePlacement(assets.get(type.bends)) : null,
        windStrengthMult: type.windStrengthMult,
      })),
      placement: parsePlacement(assets.get('treePlacement')),
      clusters: treeClusters,
      crowns,
      burn: this.burnMap.uniforms,
      physics,
    });
    this.addOutside(this.trees.group);
    this.setWildFire(assets, this.grass, this.trees, heightField, physics);
    this.water.reflection.tag(this.trees.group);
    this.addOutside(this.grass.group);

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
    this.addOutside(this.groundCover.group);

    this.weather = new Weather({
      calendar: this.calendar,
      seasons: this.seasons,
      heightField: this.heightField,
      trees: this.trees,
      water: this.water,
      terrainMaterial: this.terrainMaterial,
      wind: this.wind,
      windLines: this.windLines,
      snowCover: this.snowCover,
      mistTexture: assets.get('mistTexture'),
      sky: {
        skyColor: this.fog.uniforms.uFogSkyColor as THREE.IUniform<THREE.Color>,
        horizonColor: this.fog.uniforms
          .uFogHorizonColor as THREE.IUniform<THREE.Color>,
      },
    });
    this.weather.restoreRainbows(this.savedRainbows);
    this.weather.resize(this.viewHeight, this.viewDpr);
    this.weather.start(this.dayNight.phase, this.weatherFrame.focus);
    this.addOutside(this.weather.group);
    this.seasons.invalidate();
    this.events.emit('loaded');
  }

  public furnishVillages(assets: Assets): THREE.Object3D {
    const { villages } = this;
    if (!villages) throw new Error('The villages need the loaded terrain');
    const models = Object.fromEntries(
      VILLAGES.sites.map(({ id, model }) => [id, assets.get(model)]),
    ) as VillageModels['models'];
    const textures = Object.fromEntries(
      Object.entries(VILLAGES.textures).map(([name, { texture }]) => [
        name,
        assets.get(texture),
      ]),
    );
    villages.furnish({ models, textures, burnt: this.burnt });
    this.water?.reflection.tag(villages.group);
    return villages.group;
  }

  public restoreBurnt(burnt: BurntThings): void {
    this.burnt = burnt;
  }

  public restoreTime(saved: TimeSave | null): void {
    this.savedRainbows = saved?.rainbow ?? null;
    if (saved) {
      this.dayNight.hour = saved.hour;
      this.dayNight.dayCount = saved.dayCount;
      this.calendar.restore(saved, saved.hour);
    }
    this.calendar.start();
    this.seasons.invalidate();
  }

  public timeSnapshot(): TimeSave {
    return {
      ...this.calendar.snapshot(this.dayNight.hour, this.dayNight.dayCount),
      rainbow: this.weather?.rainbowSave ?? this.savedRainbows,
    };
  }

  public setDay(day: number): void {
    this.calendar.setDay(day);
    this.applySeasonNow();
  }

  public skipSeason(): void {
    this.calendar.skipToNextSeason();
    this.applySeasonNow();
  }

  public applySeasonNow(): void {
    this.seasons.invalidate();
    this.weather?.applySeason(
      this.calendar.season,
      this.dayNight.phase,
      this.weatherFrame.focus,
    );
  }

  public setFoliage(reach: FoliageReachConfig): void {
    this.grass?.setReach(reach);
    this.groundCover?.setReachScale(
      Math.min(1, reach.reach / GRASS.fadeRadius),
    );
  }

  public setIndoors(haze: ShrineHaze | null): void {
    const indoors = haze !== null;
    this.lighting.isEnabled = !indoors;
    for (const object of this.outside) object.visible = !indoors;
    const uniforms = this.fog.uniforms;
    const set = (name: string, value: number): void => {
      const uniform = uniforms[name];
      if (uniform) uniform.value = value;
    };
    set('uFogMax', indoors ? 0 : FOG.max);
    set('uFogAirDensity', haze ? haze.density : FOG.airDensity);
    set('uFogAirStart', haze ? haze.start : FOG.airStart);
    set('uFogAirMax', haze ? haze.max : FOG.airMax);
    if (!haze) return;
    for (const name of ['uFogHorizonColor', 'uFogSkyColor'])
      (uniforms[name]?.value as THREE.Color | undefined)?.set(haze.color);
    this.fog.fog.color.set(haze.color);
  }

  public updateWeather(
    player: WeatherPlayer,
    camera: THREE.Camera,
    delta: number,
  ): void {
    if (!this.weather) return;
    const frame = this.weatherFrame;
    frame.focus.copy(player.position);
    frame.camera = camera;
    frame.hour = this.dayNight.hour;
    frame.delta = delta;
    this.weather.update(frame, player, this.dayNight.phase, this.wind);
  }

  public attachFog(detached: readonly THREE.Object3D[]): void {
    this.fog.attach(this.scene);
    for (const root of detached) this.fog.attach(root);
  }

  public addBorders(
    assets: Assets,
    physics: Physics,
    openPairs: ReadonlySet<string>,
  ): RegionBorders {
    const { regions, heightField } = this;
    if (!regions || !heightField) {
      throw new Error('Region borders need the loaded regions');
    }
    this.borders = new RegionBorders({
      scene: this.scene,
      regions,
      heightField,
      physics,
      fenceModel: assets.get('fenceModel'),
      openPairs,
    });
    return this.borders;
  }

  public perchHeight(x: number, y: number, z: number): number | null {
    const reach = PLAYER.spawn.perchReach;
    return this.castPerch(x, y + reach, z, reach * 2);
  }

  public surfaceTop(x: number, z: number): number | null {
    return this.castPerch(x, World.SKY_HEIGHT, z, World.SKY_HEIGHT * 2);
  }

  public sightPoint(
    camera: THREE.Camera,
    range: number,
    out: THREE.Vector3,
  ): THREE.Vector3 | null {
    const { heightField, perchRay, sightHit } = this;
    if (!heightField) return null;
    const { origin, direction } = perchRay.ray;
    camera.getWorldPosition(origin);
    camera.getWorldDirection(direction);
    perchRay.far = range;
    const land = heightField.raymarch(origin, direction, range, sightHit);
    if (land.hit) perchRay.far = land.distance;
    const toWater = (WATER.level - origin.y) / direction.y;
    if (toWater > 0) perchRay.far = Math.min(perchRay.far, toWater);
    const landmark = this.nearestOnRay([
      ...this.perches,
      ...(this.shrines?.buildings ?? []),
    ]);
    const distance = landmark?.distance ?? perchRay.far;
    if (distance >= range) return null;
    out.copy(origin).addScaledVector(direction, distance);
    const isOnIsland =
      Math.abs(out.x) < TERRAIN.width / 2 &&
      Math.abs(out.z) < TERRAIN.depth / 2;
    return isOnIsland ? out : null;
  }

  public trackFeet(
    position: THREE.Vector3,
    camera: THREE.Camera,
    walking: boolean,
    delta: number,
  ): void {
    const isOnGround =
      walking && !(this.floors?.covers(position.x, position.z) ?? false);
    this.sandPrints?.update(position, isOnGround, delta);
    this.snowCover?.update(position, camera, isOnGround, delta);
  }

  public viewFrom(
    focus: THREE.Vector3,
    camera: THREE.Camera,
    delta: number,
  ): void {
    this.sky?.group.position.copy(camera.position);
    this.fog.viewFrom(camera);
    this.trees?.viewFrom(camera);
    this.grass?.viewFrom(focus, camera, delta);
    this.water?.followFocus(focus, camera, delta);
    this.snowCover?.viewFrom(focus, camera, delta);
    this.weather?.viewFrom(camera);
  }

  public prepareRender(
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
  ): void {
    const { instanceView } = this;
    instanceView.update(camera, this.lighting.aimShadow());
    this.rocks?.prepareRender(instanceView);
    this.flowers?.prepareRender(instanceView);
    this.shallows?.prepareRender(instanceView);
    this.trees?.prepareRender(instanceView);
    this.grass?.prepareRender(renderer);
    this.water?.prepareRender(renderer, camera, this.isFrozen);
  }

  public watchFrom(overlook: THREE.Vector3 | null): void {
    this.overlook = overlook;
    this.trees?.showFar(overlook ? this.heightField : null);
    this.rocks?.showFar(overlook !== null);
    this.bushes?.showFar(overlook !== null);
    this.flowers?.showFar(overlook !== null);
  }

  public update(
    focus: THREE.Vector3,
    camera: THREE.Camera,
    delta: number,
  ): void {
    const scenery = this.overlook ?? focus;
    this.borders?.update(focus, delta);
    this.updateAtmosphere(focus, camera, delta);
    this.terrain?.update(scenery);
    this.terrainMaterial?.update(delta);
    this.seaWaves?.update(delta);
    if (this.sky) {
      this.water?.update({
        focus,
        camera,
        delta,
        sunDirection: this.sky.sun.direction,
        moonDirection: this.sky.moon.direction,
        moonOpacity: this.sky.moon.opacity,
        rain: this.weather?.rain.intensity ?? 0,
        day: this.dayNight.current,
        fogColor: this.dayNight.current.fogColor,
        bloodMoon: this.dayNight.bloodMoon,
      });
    }
    this.rocks?.update(scenery);
    this.bones?.update(scenery);
    this.yutaCamp?.update(
      scenery,
      camera,
      delta,
      this.wind,
      this.weather?.fireDamp ?? 0,
    );
    this.villages?.update(
      scenery,
      camera,
      delta,
      this.wind,
      this.dayNight.hour,
    );
    this.spires?.update();
    this.floatingRocks?.update(delta);
    const wind = this.wind;
    this.bushes?.update(scenery, delta, wind);
    this.flowers?.update(scenery, delta, wind);
    this.butterflies?.update(
      focus,
      delta,
      this.dayNight.hour,
      this.calendar.season,
    );
    this.fireflies?.update(
      focus,
      delta,
      this.dayNight.hour,
      this.calendar.season,
    );
    this.lilies?.update(scenery, delta);
    this.shallows?.update(scenery);
    this.windLines?.update(focus, this.dayNight.current, delta);
    this.trees?.update(scenery, camera, delta, wind);
    this.grass?.update(focus, camera, delta, wind);
    if (this.grass)
      this.groundCover?.update(delta, this.grass.params.useForestCover, wind);
  }

  public resize(height: number, dpr: number): void {
    this.viewHeight = height;
    this.viewDpr = dpr;
    this.weather?.resize(height, dpr);
    this.shrines?.resize(height, dpr);
  }

  public destroy(): void {
    this.lighting.destroy();
    this.sky?.destroy();
    this.terrain?.destroy();
    this.terrainMaterial?.destroy();
    this.seaMap?.destroy();
    this.water?.destroy();
    this.poolWater?.destroy();
    this.rocks?.destroy();
    this.bones?.destroy();
    this.spires?.destroy();
    this.floatingRocks?.destroy();
    this.shrines?.destroy();
    this.yutaCamp?.destroy();
    this.villages?.destroy();
    this.borders?.destroy();
    this.mountains?.destroy();
    this.bushes?.destroy();
    this.flowers?.destroy();
    this.butterflies?.destroy();
    this.fireflies?.destroy();
    this.lilies?.destroy();
    this.shallows?.destroy();
    this.windLines?.destroy();
    this.sandPrints?.destroy();
    this.snowCover?.destroy();
    this.wildFire?.destroy();
    this.burnMap.destroy();
    this.trees?.destroy();
    this.grass?.destroy();
    this.groundCover?.destroy();
    this.weather?.destroy();
    this.forestCover?.destroy();
    this.aurora.destroy();
    this.bloodMoon.destroy();
    this.seasons.destroy();
    this.calendar.destroy();
    this.events.destroy();
  }

  private static maskSpots(): number[] {
    return MASKS.list.flatMap(({ spot }) =>
      spot.place === 'ground' ? [spot.x, spot.z] : [],
    );
  }

  private static padSpots(placement: PlacementSet): NavPoint[] {
    const rows = placement.types[0] ?? new Float32Array();
    const spots: NavPoint[] = [];
    for (let row = 0; row < rows.length; row += placement.fieldCount)
      spots.push({ x: rows[row] ?? 0, z: rows[row + 2] ?? 0 });
    return spots;
  }

  private setWildFire(
    assets: Assets,
    grass: Grass,
    trees: Trees,
    heightField: HeightField,
    physics: Physics,
  ): void {
    const lowest = WATER.level + FIRE.ground.aboveWater;
    this.wildFire = new WildFire(this.burnMap, this.scorches, {
      noise: assets.get('perlinNoise'),
      ground: {
        height: (x, z) => heightField.getHeight(x, z),
        canBurn: (x, z) =>
          heightField.getHeight(x, z) > lowest &&
          !heightField.isRockSlope(x, z) &&
          grass.growsAt(x, z),
      },
      forEachTree: (x, z, reach, visit) => {
        trees.forEachTree(x, z, reach, visit);
      },
      forEachBush: (x, z, reach, visit) => {
        this.bushes?.forEachBush(x, z, reach, visit);
      },
      things: () => this.villages?.things ?? [],
      isWalled: (from, to) => physics.isWalled(from, to),
      isBuilding: (point, normal) => physics.isBuilding(point, normal),
    });
    this.scene.add(this.wildFire.flames.mesh);
  }

  private setSeasons(): void {
    this.seasons.events.on('lookChanged', this.applySeasonLook);
  }

  private castPerch(
    x: number,
    y: number,
    z: number,
    far: number,
  ): number | null {
    this.perchRay.set(this.perchOrigin.set(x, y, z), World.DOWN);
    this.perchRay.far = far;
    return this.nearestOnRay(this.perches)?.point.y ?? null;
  }

  private get perches(): THREE.Object3D[] {
    return [
      this.spires?.group,
      this.floatingRocks?.group,
      this.villages?.group,
    ].filter((group) => group !== undefined);
  }

  private nearestOnRay(
    targets: readonly THREE.Object3D[],
  ): THREE.Intersection | null {
    for (const target of targets) target.updateMatrixWorld(true);
    return this.perchRay.intersectObjects([...targets], true)[0] ?? null;
  }

  private addOutside(...objects: THREE.Object3D[]): void {
    this.scene.add(...objects);
    this.outside.push(...objects);
  }

  private readonly applySeasonLook = (look: SeasonLook): void => {
    this.dayNight.applySeason(look.dayNight);
    if (this.sky) {
      this.sky.clouds.applySeason(look.clouds);
      this.sky.sun.hidden = this.calendar.season === 'rain';
    }
    this.grass?.applySeason(look.grass, this.seasons.groundPaint(look));
    this.groundCover?.applySeason(look.groundCover);
    this.terrainMaterial?.applySeason(look.terrain);
    this.water?.applySeason(look.water);
    this.bushes?.applySeason(look.bush);
  };

  private updateSeasons(delta: number): void {
    const { dayNight, calendar, seasons } = this;
    calendar.update(dayNight.hour);
    seasons.update(dayNight.hour, dayNight.phase);
    this.bloodMoon.update();
    this.aurora.update(delta);
    this.wind.season = calendar.season;
    const { blendFrom, blendTo, progress } = seasons;
    this.rocks?.moss.applySeason(blendFrom, blendTo, progress);
    this.bones?.applySeason(blendFrom, blendTo, progress);
    this.villages?.applySeason(blendFrom, blendTo, progress);
    this.shallows?.applySeason(blendFrom, blendTo, progress);
    this.trees?.applySeason(blendFrom, blendTo, progress);
  }

  private updateAtmosphere(
    focus: THREE.Vector3,
    camera: THREE.Camera,
    delta: number,
  ): void {
    const { sky, forestCover, heightField, dayNight } = this;
    if (!sky || !forestCover || !heightField) return;
    dayNight.update(this.isClockHeld ? 0 : delta);
    this.updateSeasons(delta);
    this.wind.update(delta, dayNight.hour, dayNight.dayCount);
    this.celestial.moonNight = this.calendar.moonNight(dayNight.hour);
    this.celestial.bloodMoon = dayNight.bloodMoon;
    this.celestial.bloodStars = this.bloodMoon.active;
    this.celestial.aurora = this.aurora.brightness;
    sky.update(camera.position, dayNight, this.celestial, delta, this.wind);
    camera.updateMatrixWorld();
    this.fog.update({
      current: dayNight.current,
      camera,
      focus,
      groundHeight: heightField.getHeight(focus.x, focus.z),
      sunDirection: sky.sun.direction,
      sunGlow: sky.sun.glowColor,
      forestCover,
      delta,
    });
    this.lighting.applyDayNight(dayNight.current, this.fog.interior);
    this.lighting.update(focus, dayNight.hour);
    this.mountains?.update({
      sunDirection: sky.sun.direction,
      fogColor: this.fog.fog.color,
      horizonColor: this.fog.uniforms.uFogHorizonColor?.value as THREE.Color,
    });
  }
}
