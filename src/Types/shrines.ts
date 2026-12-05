import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Physics from '../Game/Core/Physics/Physics';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { TrialTileLook } from './rememberedPath';

export type ShrineName = 'blue';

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
  | 'ramp';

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

export interface ShrineHallSetup {
  readonly scene: THREE.Scene;
  readonly physics: Physics;
  readonly hall: GLTF;
  readonly props: Readonly<Record<ShrinePropName, GLTF>>;
  readonly textures: ShrineTextures;
  readonly trialTile: TrialTileLook;
  readonly noise: THREE.Texture; // shared perlin noise the island water ripples with
  readonly pool: GLTF; // pool surface grids, one per fluid mesh in the hall, in hall order
  readonly lightShafts: GLTF; // light-shaft cones, one per configured shaft, named in shaft order
  readonly rewardScreens: Readonly<Record<RewardState, THREE.Texture>>; // baked reward terminal text, alpha only
}

export interface ShrineHallConfig {
  readonly region: number; // the region whose shrine opens this hall
  readonly origin: readonly [number, number, number]; // m, hall floor centre, far above the island so nothing outside shows
  readonly solidSurfaces: readonly ShrineSurface[]; // surfaces the player collides with
  readonly normalScale: number;
  readonly anisotropy: number; // texture filtering samples, keeps the floor sharp at grazing angles
  readonly key: {
    readonly color: number;
    readonly intensity: number;
    readonly direction: readonly [number, number, number]; // hall-local, light comes from here toward the origin
  };
  readonly lightmapScale: number; // irradiance the brightest lightmap texel stands for, printed by the bake (times pi in three)
  readonly trimGlow: number; // emissive intensity of the glyph and line glow on the trim sheet
  readonly crystalColor: number;
  readonly crystalGlow: number; // linear multiplier above 1, so bloom catches the bulbs
  readonly placeholderColors: Readonly<
    Record<'water' | 'landing' | 'veil' | 'screen' | 'flame', number>
  >;
  readonly veilOpacity: number;
  readonly haze: ShrineHaze;
  readonly hemisphere: {
    readonly sky: number;
    readonly ground: number;
    readonly intensity: number;
  };
  readonly roughness: { readonly stone: number };
  readonly marble: {
    readonly roughness: number; // polished floor slabs and stairs
    readonly tint: number; // cool multiplier that pulls the warm bake back toward white stone
    readonly reflection: number; // env map intensity on the slabs only
  };
  readonly reflection: {
    readonly size: number; // px per cube face of the captured hall
    readonly height: number; // m above the hall floor the capture is taken from
    readonly intensity: number;
    readonly near: number; // m, capture camera clip planes
    readonly far: number; // m
  };
  readonly exitReach: number; // m from the door behind the portal veil that walking in leaves the hall
  readonly reward: {
    readonly lift: number; // m, sanctum dais top above the sanctum foot
    readonly reach: number; // m from the terminal foot that E wakes the shrine
    readonly ringRadius: number; // m
    readonly ringOpacity: number;
    readonly burst: number; // ring opacity kick when the shrine wakes
    readonly colors: Readonly<Record<RewardState, number>>;
    readonly ringLift: number; // m the ring floats above the dais
  };
  readonly terminalScreen: {
    readonly canvas: number; // px square the screen text draws into
    readonly textWidth: number; // widest line as a share of the canvas, fits inside the round screen
    readonly fontName: string; // the game font, drawn on the screens
    readonly fontUrl: string;
    readonly lineWidth: number; // px, ornament stroke
    readonly ornamentAlpha: number;
    readonly ornamentGap: number; // px left clear either side of the diamond
    readonly diamond: number; // px, side of the centre diamond
    readonly titleSpacing: number; // px between title letters
    readonly lineSpacing: number; // px between line letters
    readonly lineHeight: number; // line pitch as a multiple of the font size
  };
  readonly shadow: {
    readonly mapSize: number; // px
    readonly reach: number; // m, half the shadow box that follows the player
    readonly bias: number;
    readonly normalBias: number;
    readonly bakedStrength: number; // share of the baked light a shadow takes away
    readonly near: number; // m, shadow camera near plane
  };
  readonly lights: readonly ShrineLight[];
}

export interface ShrineLight {
  readonly position: readonly [number, number, number]; // hall-local m
  readonly color: number;
  readonly intensity: number;
  readonly distance: number; // m
  readonly decay: number;
}

export interface ShrineHaze {
  readonly color: number;
  readonly density: number; // 1/m
  readonly start: number; // m from the camera before the haze begins
  readonly max: number; // 0 to 1, thickest the haze gets
}

export interface ShrineShaft {
  readonly top: readonly [number, number, number]; // hall-local m, where the shaft leaves the ceiling
  readonly bottom: readonly [number, number, number]; // hall-local m, where it meets the floor (matches the baked light pool)
}

export interface ShrineEffectsConfig {
  readonly theme: number; // shrine colour the portal, shafts and motes derive from
  readonly flame: {
    readonly width: number; // m
    readonly height: number; // m
    readonly body: number;
    readonly core: number;
    readonly poolLift: number; // m the glow pool floats above the flame's base
  };
  readonly embers: ShrineParticles;
  readonly smoke: ShrineParticles & { readonly color: number };
  readonly portal: {
    readonly base: number; // theme multiplier for the dark depth
    readonly rim: number; // theme multiplier for the hot border and glints
  };
  readonly shafts: {
    readonly whiten: number; // 0 to 1 pull of the beam colour toward white
    readonly opacity: number;
    readonly floor: number; // 0 to 1 brightness kept where the beam lands
    readonly topRadius: number; // m
    readonly bottomRadius: number; // m
    readonly list: readonly ShrineShaft[];
    readonly seedStart: number; // flicker phase of the first shaft
    readonly seedStep: number; // phase added per shaft
  };
  readonly motes: {
    readonly count: number;
    readonly brightness: number; // theme multiplier
    readonly inset: number; // m kept clear of the walls
    readonly floorLift: number; // m above the hall floor the lowest mote may start
    readonly speed: { readonly min: number; readonly span: number }; // drift rate, min plus up to span
  };
  readonly water: {
    readonly cullMargin: number; // m the pool's box grows by, so waves never poke out of it
    readonly color: number;
    readonly opacity: number; // looking straight down, fresnel raises it toward 1
    readonly depth: number; // m from the surface to the basin floor
    readonly absorption: number; // per m of view path through the water, fades the floor with distance
    readonly timeRate: number;
    readonly reflection: {
      readonly strength: number; // reflectivity at grazing angles
      readonly fresnelPower: number;
      readonly fresnelMin: number; // reflectivity looking straight down
      readonly distortion: number; // screen uv the ripples bend the mirror by
    };
    readonly normals: {
      readonly scale: number; // noise uv per m
      readonly speed: number;
      readonly strength: number;
    };
    readonly glint: {
      readonly direction: readonly [number, number, number]; // toward the light the wavelets sparkle with
      readonly strength: number;
      readonly sharpPower: number; // tight hot glints that bloom
      readonly sharpStrength: number;
      readonly softPower: number; // broad sheen around them
      readonly softStrength: number;
    };
    readonly refraction: {
      readonly scale: number; // share of the drawing buffer per axis for the view under the pool
      readonly bend: number; // screen uv the ripples bend the basin floor by
    };
    readonly waves: {
      readonly timeScale: number; // share of real time the waves run at
      readonly cell: number;
      readonly list: readonly (readonly [number, number, number, number])[]; // heading rad, wavelength m, amplitude m, steepness
    };
    readonly mirror: {
      readonly scale: number; // share of the drawing buffer per axis
      readonly samples: number; // msaa
      readonly clipBias: number; // m below the surface still mirrored
    };
  };

  readonly shield: {
    readonly color: number; // same pair as the region light wall
    readonly hot: number;
    readonly gridScale: number; // m per hex cell
    readonly scrollSpeed: number;
    readonly strength: number; // share of the light wall's glow
    readonly hitSlots: number; // arrow ripples that can show at once
    readonly hitLife: number; // s a ripple lasts
    readonly rippleSpeed: number; // m/s a ripple ring spreads
    readonly breakTime: number; // s the shield crumbles away once the trial is solved
  };
  readonly lantern: {
    readonly flameWidth: number; // small flame that fits inside the cage
    readonly flameHeight: number;
    readonly halo: number;
    readonly haloSize: number;
    readonly haloOpacity: number;
    readonly pool: number;
    readonly poolSize: number;
    readonly poolOpacity: number;
  };
  readonly landing: { readonly color: number };
  readonly screen: { readonly color: number };
  readonly glyphPulse: {
    readonly speed: number; // rad/s
    readonly depth: number; // 0 to 1 share of the glow that breathes
  };
}

export interface ShrineParticles {
  readonly perFlame: number;
  readonly start: number; // m above the flame base
  readonly rise: number; // m climbed over one life
  readonly drift: number; // m sideways over one life
  readonly size: readonly [number, number]; // base point size and its change over life, view-scaled
  readonly speed: { readonly min: number; readonly span: number }; // per-particle rate multiplier, min plus up to span
}

export interface ShrineSiteConfig {
  readonly name: string; // shown on the enter prompt
  readonly model: 'blueShrineModel' | 'redShrineModel' | 'greenShrineModel';
  readonly color: number;
  readonly sinkDepth: number; // m the base settles into the ground, ceiling when the footprint fit seats it
  readonly forwardOffset: number; // m the activation spot sits toward the map centre, onto the standing base
}

export interface ShrineEmbersConfig {
  readonly count: number;
  readonly size: number; // m
  readonly riseSpeed: number; // m/s, randomised 0.6 to 1.4 times
  readonly riseHeight: number; // m each ember climbs before it loops
  readonly opacity: number;
}

export interface ShrineBeaconConfig {
  readonly nearHide: number; // m from the shrine where the beam is gone
  readonly nearFull: number; // m from the shrine where it is at full strength
  readonly height: number; // m
  readonly width: number; // m billboard width, the hot core is about a twelfth
  readonly topWidth: number; // width high up as a share of the base
  readonly taperCurve: number; // higher thins sooner near the base
  readonly minPixelWidth: number; // px the core never drops below on screen
  readonly fogMinVisibility: number; // fog transmittance floor so a far beacon stays a waypoint
  readonly hideOpacity: number; // below this the beacon stops drawing
  readonly pulseRate: number; // rad/s of the opacity pulse
  readonly dawn: readonly [number, number]; // hours the beam fades out over at sunrise
  readonly dusk: readonly [number, number]; // hours it fades back in over at sunset
  readonly intensity: number;
  readonly streakSpeed: number; // energy bands rising up the column
  readonly pulse: number; // breathing depth
  readonly moteCount: number;
  readonly moteRise: number; // m
  readonly moteSpread: number; // m spiral radius at the base
  readonly moteSize: number; // m
  readonly fadeSpeed: number; // 1/s
}

export interface ShrinesConfig {
  readonly targetHeight: number; // m, each model is scaled so its bounds are this tall
  readonly maxTilt: number; // rad, how far a model may lean to follow its fitted footprint plane
  readonly probeTilt: number; // rad, the lean cap when only the four probes give the slope
  readonly fitSink: number; // m, sink cap once the footprint fit seats the base
  readonly seatPercentile: number; // share of footprint residuals the base rests under
  readonly lift: number; // m the activation spot sits above the ground
  readonly activateRadius: number; // m from the activation spot that counts as on the base
  readonly fadeSpeed: number; // 1/s
  readonly hideGlow: number; // ring glow below which a far ring is hidden
  readonly ringMinScale: number; // ring scale at zero glow, 1 at full glow
  readonly pulseSpeed: number; // rad/s
  readonly innerRadius: number; // m, embers rise inside this
  readonly embers: ShrineEmbersConfig;
  readonly beacon: ShrineBeaconConfig;
  readonly sites: readonly ShrineSiteConfig[]; // one per region, in region order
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

export type ShrineTravelState = 'outside' | 'entering' | 'inside' | 'exiting';

export interface ShrineTravelConfig {
  readonly dissolveOut: number; // s Inyo takes to burn away
  readonly dissolveIn: number; // s Inyo takes to form again
  readonly coverFade: number; // s the screen takes to go black or clear
  readonly themeLightness: readonly [number, number]; // HSL lightness clamp for the shrine colour on Inyo
  readonly coreWhiten: number; // 0 to 1 pull of the gather core toward white
  readonly settle: number; // s the cover holds after the hall is built
  readonly gather: number; // s the motes swirl in before Inyo forms
  readonly gatherHandOff: number; // share of the gather after which Inyo starts forming
  readonly burn: {
    readonly hot: number; // colour right at the burning edge
    readonly edge: number; // noise width of the glowing band
    readonly scale: number; // noise cells per m on the body
    readonly glow: number;
  };
  readonly motes: {
    readonly count: number;
    readonly size: number; // m
    readonly radius: readonly [number, number]; // m from Inyo they start at
    readonly swirl: readonly [number, number]; // rad turned on the way in
    readonly startHeight: readonly [number, number];
    readonly rise: readonly [number, number];
    readonly stagger: number; // latest share of the gather a mote may start at
    readonly scale: readonly [number, number];
    readonly twinkle: readonly [number, number]; // rad/s
    readonly boost: number; // colour lift so bloom catches them
  };
}

export type RewardState = 'locked' | 'active' | 'done' | 'complete' | 'spent';

export interface RewardTerminalSetup {
  readonly parent: THREE.Object3D; // hall group
  readonly foot: THREE.Vector3; // hall-local, the dais top under the terminal
  readonly screen: THREE.ShaderMaterial; // this terminal's own screen surface
  readonly screens: Readonly<Record<RewardState, THREE.Texture>>;
}
