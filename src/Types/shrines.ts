import type { ColliderDesc } from '@dimforge/rapier3d-compat';
import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type EventEmitter from '../Game/Core/EventEmitter';
import type Physics from '../Game/Core/Physics/Physics';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { AssetId } from './assets';
import type { RewardId } from './chests';
import type { ToastRequest } from './hud';
import type { MazeWallMove } from './maze';
import type { TrialHit, TrialHudView } from './shrineHud';

export type ShrineName = 'blue' | 'red' | 'green';

export type ShrineHallName = Extract<ShrineName, 'blue' | 'red' | 'green'>; // shrines whose hall is built

export type ShrinePropName =
  | 'terminal'
  | 'reward_sanctum'
  | 'exit_portal'
  | 'brazier'
  | 'fire_stand'
  | 'lantern';

export type ShrineSurface =
  | 'floor'
  | 'bay'
  | 'wall'
  | 'trim'
  | 'relief'
  | 'runner'
  | 'crystal'
  | 'water'
  | 'landing'
  | 'veil'
  | 'portal'
  | 'screen'
  | 'flame'
  | 'ramp'
  | 'lava'
  | 'poison'
  | 'bone'
  | 'foliage'
  | 'ivy'
  | 'mould'
  | 'decor';

export type ShrineFluid = 'water' | 'lava' | 'poison';

export interface ShrineTextures {
  readonly slabAlbedo: THREE.Texture;
  readonly slabNormal: THREE.Texture;
  readonly wallAlbedo: THREE.Texture;
  readonly trimAlbedo: THREE.Texture;
  readonly trimEmissive: THREE.Texture;
  readonly reliefAlbedo: THREE.Texture;
  readonly reliefNormal: THREE.Texture;
  readonly runnerAlbedo: THREE.Texture;
  readonly runnerNormal: THREE.Texture;
  readonly lightmap: THREE.Texture; // baked hall light on the second UV set, sqrt-encoded
}

export type ShrineGreen = Extract<ShrineSurface, 'ivy' | 'mould'>;

export type ShrineShapes = ReadonlyMap<THREE.Mesh, THREE.BufferGeometry>; // model mesh to its own copy, already in place

export interface ShrineHallSetup {
  readonly scene: THREE.Scene;
  readonly physics: Physics;
  readonly layout: ShrineHallLayout;
  readonly hall: GLTF;
  readonly props: Readonly<Record<ShrinePropName, GLTF>>;
  readonly shapes: ShrineShapes; // of the hall and the props, used up by this hall
  readonly textures: ShrineTextures;
  readonly noise: THREE.Texture;
  readonly pool: GLTF | null; // pool surface grids, one per fluid mesh in the hall, in hall order; a water hall needs it
  readonly lavaSplash: GLTF | null;
  readonly lightShafts: GLTF | null;
  readonly rewardScreens: Readonly<Record<RewardState, THREE.Texture>>;
  readonly theme: ShrineTheme;
  readonly greens: Readonly<Record<ShrineGreen, THREE.Texture>> | null; // painted cut-out plants, null in a hall without them
  readonly trial: ShrineTrialFactory | null;
}

export interface ShrineTrialEvents {
  solved: undefined;
  toast: ToastRequest;
  failed: undefined;
  hit: TrialHit;
  wallsMoved: MazeWallMove;
}

export interface ShrineTrial {
  readonly events: EventEmitter<ShrineTrialEvents>;
  readonly reflective: readonly THREE.MeshStandardMaterial[];
  readonly title: string;
  readonly objective: string | null; // what to do now, null hides the line
  readonly progress: number;
  readonly hud: TrialHudView;
  prompt(feet: THREE.Vector3): string | null; // hall-local feet, the label of what interact does here
  interact(): void;
  solve(): void;
  settle(): void;
  restart(): void;
  onReflected?(): void; // the hall's mirror image was just taken
  update(feet: THREE.Vector3 | null, delta: number): void; // hall-local feet
  destroy(): void;
}

export interface ShrineTrialHost {
  readonly group: THREE.Group;
  readonly screen: THREE.ShaderMaterial;
  readonly shafts: readonly ShrineShaft[];
  marker(name: string, position: THREE.Vector3): number;
  shell(surface: ShrineSurface): THREE.Mesh | null;
  part(name: string): THREE.Group | null;
  placeTerminal(foot: THREE.Vector3, yaw: number): THREE.ShaderMaterial; // stands one more terminal at a hall-local spot, returns its own screen
  isInHazard(feet: THREE.Vector3): boolean; // world feet
  separateMaterials(parts: readonly THREE.Group[]): readonly THREE.Material[]; // gives the parts their own copies, so patching them leaves the rest of the hall alone
  addCollider(collider: ColliderDesc, isCameraBlocker?: boolean): number;
  removeCollider(handle: number): void;
  moveCollider(handle: number, x: number, y: number, z: number): void; // world centre of a collider addCollider made
  addHazard(box: THREE.Box3): void; // hall-local surface that hurts, flat at its level
  removeHazard(box: THREE.Box3): void;
  bakedMaterial(
    source: THREE.Mesh,
    lightmap: THREE.Texture,
    lightmapScale: number,
  ): THREE.Material;
  shadeBakedLight(material: THREE.MeshStandardMaterial): void;
}

export type ShrineTrialFactory = (host: ShrineTrialHost) => ShrineTrial;

export interface ShrineTrialSource {
  readonly assets: readonly AssetId[];
  readonly create: ShrineTrialFactory;
  readonly rehearse?: ShrineTrialFactory; // the same look with nothing in the game tied to it
}

export interface ShrineHallLayout {
  readonly region: number;
  readonly model: AssetId;
  readonly lightmap: AssetId;
  readonly lightmapScale: number; // irradiance the brightest lightmap texel stands for, printed by the bake (times pi in three)
  readonly fluid: ShrineFluid;
  readonly isOvergrown: boolean;
  readonly needsBow: boolean; // trial is shot, so the hall stays sealed until the bow is found
  readonly shafts: ShrineShafts | null;
  readonly lights: readonly ShrineLight[];
  readonly reward: RewardId | null; // earned by waking this shrine
  readonly parts: readonly string[];
  readonly drawbridge: ShrineDrawbridge | null;
}

export interface ShrineDrawbridge {
  readonly node: string; // hall node holding the leaf meshes, its origin is the hinge
  readonly lift: number;
  readonly lowerTime: number;
}

export interface ShrineShafts {
  readonly model: AssetId;
  readonly list: readonly ShrineShaft[];
}

export interface ShrineHueShift {
  readonly albedo: number; // 0 to 1, hue the painted colour of the stone textures turns
  readonly glow: number; // 0 to 1, hue the glyph glow turns
}

export interface ShrineTheme {
  readonly accent: number;
  readonly key: number;
  readonly crystal: number;
  readonly placeholders: Readonly<
    Record<'water' | 'landing' | 'veil' | 'screen', number>
  >;
  readonly haze: number;
  readonly hemisphere: { readonly sky: number; readonly ground: number };
  readonly marbleTint: number;
  readonly shield: { readonly color: number; readonly hot: number };
  readonly landing: number;
  readonly screen: number;
  readonly reward: Readonly<Record<RewardState, number>>;
  readonly hue: ShrineHueShift | null; // null keeps the textures' own colours
}

export interface ShrineHallConfig {
  readonly greensAlphaTest: number;
  readonly origin: readonly [number, number, number]; // hall floor centre, far above the island so nothing outside shows
  readonly solidSurfaces: readonly ShrineSurface[];
  readonly normalScale: number;
  readonly anisotropy: number;
  readonly key: {
    readonly intensity: number;
    readonly direction: readonly [number, number, number]; // hall-local, light comes from here toward the origin
  };
  readonly hueBand: readonly [number, number]; // texture saturation over which a theme's hue shift fades in, grey stone below it stays
  readonly trimGlow: number;
  readonly crystalGlow: number; // linear multiplier above 1, so the bulbs look lit
  readonly flameColor: number;
  readonly veilOpacity: number;
  readonly haze: Omit<ShrineHaze, 'color'>;
  readonly hemisphere: { readonly intensity: number };
  readonly roughness: { readonly stone: number };
  readonly hazard: {
    readonly depth: number;
  };
  readonly bone: {
    readonly color: number;
    readonly roughness: number;
    readonly under: number;
    readonly glow: number;
    readonly stain: number;
  };
  readonly marble: {
    readonly roughness: number;
    readonly reflection: number;
  };
  readonly reflection: {
    readonly size: number;
    readonly height: number;
    readonly intensity: number;
    readonly near: number;
    readonly far: number;
  };
  readonly exitReach: number;
  readonly reward: {
    readonly lift: number;
    readonly reach: number;
    readonly ringRadius: number;
    readonly ringOpacity: number;
    readonly burst: number;
    readonly ringLift: number;
  };
  readonly terminalScreen: {
    readonly canvas: number; // px square the screen text draws into
    readonly textWidth: number;
    readonly fontName: string;
    readonly fontUrl: string;
    readonly lineWidth: number; // px, ornament stroke
    readonly ornamentAlpha: number;
    readonly ornamentGap: number; // px left clear either side of the diamond
    readonly diamond: number; // px, side of the centre diamond
    readonly titleSpacing: number;
    readonly lineSpacing: number;
    readonly lineHeight: number;
  };
  readonly shadow: {
    readonly mapSize: number; // px
    readonly reach: number;
    readonly bias: number;
    readonly normalBias: number;
    readonly bakedStrength: number;
    readonly near: number;
  };
}

export interface ShrineLight {
  readonly position: readonly [number, number, number];
  readonly color: number;
  readonly intensity: number;
  readonly distance: number;
  readonly decay: number;
}

export interface ShrineHaze {
  readonly color: number;
  readonly density: number;
  readonly start: number;
  readonly max: number;
}

export interface ShrineShaft {
  readonly top: readonly [number, number, number]; // hall-local m, where the shaft leaves the ceiling
  readonly bottom: readonly [number, number, number]; // hall-local m, where it meets the floor (matches the baked light pool)
}

export interface ShrineEffectsConfig {
  readonly flame: {
    readonly width: number;
    readonly height: number;
    readonly body: number;
    readonly core: number;
    readonly poolLift: number;
  };
  readonly embers: ShrineParticles;
  readonly smoke: ShrineParticles & { readonly color: number };
  readonly portal: {
    readonly base: number; // theme multiplier for the dark depth
    readonly rim: number; // theme multiplier for the hot border and glints
  };
  readonly shafts: {
    readonly whiten: number;
    readonly opacity: number;
    readonly floor: number;
    readonly topRadius: number;
    readonly bottomRadius: number;
    readonly seedStart: number;
    readonly seedStep: number;
  };
  readonly motes: {
    readonly count: number;
    readonly brightness: number; // theme multiplier
    readonly inset: number;
    readonly floorLift: number;
    readonly speed: { readonly min: number; readonly span: number };
  };
  readonly water: {
    readonly cullMargin: number;
    readonly color: number;
    readonly opacity: number; // looking straight down, fresnel raises it toward 1
    readonly depth: number;
    readonly absorption: number; // per m of view path through the water, fades the floor with distance
    readonly timeRate: number;
    readonly reflection: {
      readonly strength: number;
      readonly fresnelPower: number;
      readonly fresnelMin: number;
      readonly distortion: number;
    };
    readonly normals: {
      readonly scale: number;
      readonly speed: number;
      readonly strength: number;
    };
    readonly glint: {
      readonly direction: readonly [number, number, number];
      readonly strength: number;
      readonly sharpPower: number;
      readonly sharpStrength: number;
      readonly softPower: number;
      readonly softStrength: number;
    };
    readonly refraction: {
      readonly scale: number;
      readonly bend: number;
    };
    readonly waves: {
      readonly timeScale: number;
      readonly cell: number;
      readonly list: readonly (readonly [number, number, number, number])[]; // heading rad, wavelength m, amplitude m, steepness
    };
    readonly mirror: {
      readonly scale: number;
      readonly samples: number;
      readonly clipBias: number;
    };
  };

  readonly shield: {
    readonly gridScale: number;
    readonly scrollSpeed: number;
    readonly strength: number; // share of the light wall's glow
    readonly hitSlots: number;
    readonly hitLife: number;
    readonly rippleSpeed: number;
    readonly breakTime: number;
  };
  readonly lantern: {
    readonly flameWidth: number;
    readonly flameHeight: number;
    readonly halo: number;
    readonly haloSize: number;
    readonly haloOpacity: number;
    readonly pool: number;
    readonly poolSize: number;
    readonly poolOpacity: number;
  };
  readonly bulb: {
    readonly reach: number;
    readonly size: number;
    readonly sizePerMetre: number;
    readonly opacity: number;
    readonly pull: number;
  };
  readonly lava: {
    readonly cell: number;
    readonly crust: number;
    readonly flow: number;
    readonly boil: number;
    readonly fall: number;
    readonly relief: number;
    readonly hot: number;
    readonly warm: number;
    readonly deep: number;
    readonly glow: number; // melt brightness; the lava skips tone mapping so it stays saturated
    readonly rock: number;
    readonly rim: number;
    readonly glowCut: number; // additive glow layer: melt brightness below this adds nothing
    readonly glowGain: number; // additive glow layer: strength of what it adds
  };
  readonly lavaSplash: {
    readonly size: number;
    readonly embers: ShrineParticles;
  };
  readonly lavaSurface: {
    readonly emberSpots: number;
    readonly embers: ShrineParticles;
    readonly bubbles: number;
    readonly bubbleSize: number;
    readonly bubbleRate: number;
  };
  readonly poison: {
    readonly cell: number;
    readonly flow: number;
    readonly boil: number;
    readonly scum: number;
    readonly relief: number;
    readonly roughness: number; // the open liquid, low so the hall lights glint on it
    readonly scumRoughness: number;
    readonly deep: number;
    readonly body: number;
    readonly scumColor: number;
    readonly glow: number;
    readonly glowStrength: number;
    readonly blob: number;
    readonly specks: number;
    readonly speckScale: number;
  };
  readonly poisonSurface: {
    readonly moatSpots: number;
    readonly poolSpots: number;
    readonly maxPools: number;
    readonly poolCore: number; // share of a pool's side, centred, that its spots land in, so nothing rises off the floor
    readonly fumes: ShrineParticles & {
      readonly color: number;
      readonly strength: number;
      readonly spread: number;
      readonly clear: number;
    };
    readonly bubbles: {
      readonly perSpot: number;
      readonly size: { readonly min: number; readonly span: number };
      readonly rate: { readonly min: number; readonly span: number };
      readonly spread: number;
      readonly lift: number;
      readonly color: number;
      readonly rim: number;
    };
  };
  readonly fluidVeil: FluidVeilConfig;
  readonly glyphPulse: {
    readonly speed: number;
    readonly depth: number;
  };
}

export interface ShrineParticles {
  readonly perFlame: number;
  readonly start: number;
  readonly rise: number;
  readonly drift: number;
  readonly size: readonly [number, number]; // base point size and its change over life, view-scaled
  readonly speed: { readonly min: number; readonly span: number };
}

export interface ShrineSiteConfig {
  readonly name: string;
  readonly model: 'blueShrineModel' | 'redShrineModel' | 'greenShrineModel';
  readonly color: number;
  readonly sinkDepth: number;
  readonly forwardOffset: number;
}

export interface ShrineEmbersConfig {
  readonly count: number;
  readonly size: number;
  readonly riseSpeed: number;
  readonly riseHeight: number;
  readonly opacity: number;
}

export interface ShrineBeaconConfig {
  readonly nearHide: number;
  readonly nearFull: number;
  readonly height: number;
  readonly width: number; // billboard width, the hot core is about a twelfth
  readonly topWidth: number;
  readonly taperCurve: number;
  readonly minPixelWidth: number; // px the core never drops below on screen
  readonly fogMinVisibility: number; // fog transmittance floor so a far beacon stays a waypoint
  readonly hideOpacity: number;
  readonly pulseRate: number;
  readonly dawn: readonly [number, number];
  readonly dusk: readonly [number, number];
  readonly intensity: number;
  readonly streakSpeed: number;
  readonly pulse: number;
  readonly moteCount: number;
  readonly moteRise: number;
  readonly moteSpread: number;
  readonly moteSize: number;
  readonly fadeSpeed: number;
}

export interface ShrinesConfig {
  readonly targetHeight: number; // each model is scaled so its bounds are this tall
  readonly maxTilt: number;
  readonly probeTilt: number;
  readonly fitSink: number;
  readonly seatPercentile: number; // share of footprint residuals the base rests under
  readonly lift: number;
  readonly activateRadius: number;
  readonly preloadWithin: number;
  readonly keepOut: number;
  readonly routeMargin: number;
  readonly navMargin: number;
  readonly fadeSpeed: number;
  readonly hideGlow: number;
  readonly ringMinScale: number;
  readonly pulseSpeed: number;
  readonly innerRadius: number;
  readonly embers: ShrineEmbersConfig;
  readonly beacon: ShrineBeaconConfig;
  readonly sites: readonly ShrineSiteConfig[];
}

export interface ShrinesSetup {
  readonly models: readonly GLTF[];
  readonly placement: Float32Array; // x, ground y, z per shrine
  readonly heightField: HeightField;
  readonly physics: Physics;
}

export interface ShrinesEvents {
  nearChanged: { region: number | null };
  enter: { region: number };
}

export interface ShrineTravelEvents {
  entering: undefined;
}

export type ShrineTravelState = 'outside' | 'entering' | 'inside' | 'exiting';

export interface ShrineTravelConfig {
  readonly dissolveOut: number;
  readonly dissolveIn: number;
  readonly coverFade: number;
  readonly themeLightness: readonly [number, number]; // HSL lightness clamp for the shrine colour on Inyo
  readonly coreLift: number; // 0 to 1 pull of the gather core toward the hot shade, never white
  readonly settle: number;
  readonly gather: number;
  readonly gatherHandOff: number;
  readonly burn: {
    readonly hueTurn: number; // most the edge hue turns from the shrine's toward yellow, so red runs orange, green lime and blue cyan
    readonly hotLightness: number; // HSL lightness of that edge shade, kept off white
    readonly edge: number;
    readonly scale: number;
    readonly glow: number;
  };
  readonly motes: {
    readonly count: number;
    readonly size: number;
    readonly radius: readonly [number, number];
    readonly swirl: readonly [number, number];
    readonly startHeight: readonly [number, number];
    readonly rise: readonly [number, number];
    readonly stagger: number;
    readonly scale: readonly [number, number];
    readonly twinkle: readonly [number, number];
    readonly boost: number; // colour lift so bloom catches them
  };
}

export type RewardState = 'locked' | 'active' | 'done' | 'complete' | 'spent';

export interface RewardTerminalSetup {
  readonly parent: THREE.Object3D;
  readonly foot: THREE.Vector3;
  readonly screen: THREE.ShaderMaterial;
  readonly screens: Readonly<Record<RewardState, THREE.Texture>>;
  readonly colors: Readonly<Record<RewardState, number>>;
}

export interface FluidVeilConfig {
  readonly opacity: number; // how much of the hall the murk hides with the camera under lava or poison
  readonly ease: number;
  readonly renderOrder: number;
}
