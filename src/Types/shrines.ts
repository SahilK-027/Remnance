import type { ColliderDesc } from '@dimforge/rapier3d-compat';
import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type EventEmitter from '../Game/Core/EventEmitter';
import type Physics from '../Game/Core/Physics/Physics';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { ArrowKind } from './archery';
import type { AssetId } from './assets';
import type { ToastRequest } from './hud';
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

export interface ShrineHallSetup {
  readonly scene: THREE.Scene;
  readonly physics: Physics;
  readonly layout: ShrineHallLayout;
  readonly hall: GLTF;
  readonly props: Readonly<Record<ShrinePropName, GLTF>>;
  readonly textures: ShrineTextures;
  readonly noise: THREE.Texture; // shared perlin noise the island water ripples with
  readonly pool: GLTF | null; // pool surface grids, one per fluid mesh in the hall, in hall order; a water hall needs it
  readonly lavaSplash: GLTF | null; // crown splash where a pour lands; a lava hall needs it
  readonly lightShafts: GLTF | null; // light-shaft cones, one per shaft in the layout, named in shaft order
  readonly rewardScreens: Readonly<Record<RewardState, THREE.Texture>>; // baked reward terminal text, alpha only
  readonly theme: ShrineTheme;
  readonly trial: ShrineTrialFactory | null; // builds the hall's trial once the shell and colliders stand
}

export interface ShrineTrialEvents {
  solved: undefined;
  toast: ToastRequest;
  failed: undefined; // a wrong move the screen flashes for
  hit: TrialHit; // score that pops where a shot landed
}

export interface ShrineTrial {
  readonly events: EventEmitter<ShrineTrialEvents>;
  readonly reflective: readonly THREE.MeshStandardMaterial[]; // polished surfaces that take the hall reflection like the marble
  readonly title: string;
  readonly objective: string | null; // what to do now, null hides the line
  readonly progress: number; // 0 to 1
  readonly hud: TrialHudView; // updated in place every frame
  prompt(feet: THREE.Vector3): string | null; // hall-local feet, the label of what interact does here
  interact(): void;
  solve(): void; // plays the trial out as if Inyo had just beaten it
  settle(): void; // jumps straight to the solved end state, for a hall already woken
  restart(): void; // Inyo woke at the hall entry after going down
  update(feet: THREE.Vector3 | null, delta: number): void; // hall-local feet
  destroy(): void;
}

export interface ShrineTrialHost {
  readonly group: THREE.Group; // the hall, trials live in its local space
  readonly screen: THREE.ShaderMaterial; // the hall terminal's screen surface
  readonly shafts: readonly ShrineShaft[]; // light shafts in this hall, empty when it has none
  marker(name: string, position: THREE.Vector3): number; // world position of a hall marker, returns its yaw
  shell(surface: ShrineSurface): THREE.Mesh | null; // the hall's own mesh of a surface
  part(name: string): THREE.Group | null; // a layout part, pivoting on its node origin
  addCollider(collider: ColliderDesc, isCameraBlocker?: boolean): number; // fixed to the hall, removed with it; returns its handle
  removeCollider(handle: number): void;
  moveCollider(handle: number, x: number, y: number, z: number): void; // world centre of a collider addCollider made
  addHazard(box: THREE.Box3): void; // hall-local surface that hurts, flat at its level
  removeHazard(box: THREE.Box3): void;
  bakedMaterial(
    source: THREE.Mesh,
    lightmap: THREE.Texture,
    lightmapScale: number,
  ): THREE.Material; // the hall look for the source's surface, lit by another bake; the hall owns it
  shadeBakedLight(material: THREE.MeshStandardMaterial): void; // lets Inyo's live shadow darken the baked light
}

export type ShrineTrialFactory = (host: ShrineTrialHost) => ShrineTrial;

export interface ShrineTrialSource {
  readonly assets: readonly AssetId[]; // loaded with the hall
  readonly create: ShrineTrialFactory;
}

export interface ShrineHallLayout {
  readonly region: number; // the region whose shrine opens this hall
  readonly model: AssetId;
  readonly lightmap: AssetId;
  readonly lightmapScale: number; // irradiance the brightest lightmap texel stands for, printed by the bake (times pi in three)
  readonly fluid: ShrineFluid; // what the hall's m_fluid meshes are
  readonly needsBow: boolean; // trial is shot, so the hall stays sealed until the bow is found
  readonly shafts: ShrineShafts | null;
  readonly lights: readonly ShrineLight[];
  readonly arrow: ShrineArrow | null; // earned by waking this shrine, lent for each trial run until then
  readonly parts: readonly string[]; // hall nodes the trial moves, kept out of the static shell
  readonly drawbridge: ShrineDrawbridge | null;
}

export interface ShrineArrow {
  readonly kind: ArrowKind;
}

export interface ShrineDrawbridge {
  readonly node: string; // hall node holding the leaf meshes, its origin is the hinge
  readonly lift: number; // radians the leaf stands raised about its hinge x axis
  readonly lowerTime: number; // s the leaf takes to swing down once the trial is solved
}

export interface ShrineShafts {
  readonly model: AssetId; // cones named in shaft order
  readonly list: readonly ShrineShaft[];
}

export interface ShrineHueShift {
  readonly albedo: number; // 0 to 1, hue the painted colour of the stone textures turns
  readonly glow: number; // 0 to 1, hue the glyph glow turns
}

export interface ShrineTheme {
  readonly accent: number; // the colour the portal, shafts and motes derive from
  readonly key: number; // the shadow-casting key light
  readonly crystal: number; // glowing bulbs on the props
  readonly placeholders: Readonly<
    Record<'water' | 'landing' | 'veil' | 'screen', number>
  >;
  readonly haze: number;
  readonly hemisphere: { readonly sky: number; readonly ground: number };
  readonly marbleTint: number; // multiplier that pulls the warm bake toward the shrine's stone white
  readonly shield: { readonly color: number; readonly hot: number }; // same pair as the region light wall
  readonly landing: number;
  readonly screen: number;
  readonly reward: Readonly<Record<RewardState, number>>;
  readonly hue: ShrineHueShift | null; // null keeps the textures' own colours
}

export interface ShrineHallConfig {
  readonly origin: readonly [number, number, number]; // m, hall floor centre, far above the island so nothing outside shows
  readonly solidSurfaces: readonly ShrineSurface[]; // surfaces the player collides with
  readonly normalScale: number;
  readonly anisotropy: number; // texture filtering samples, keeps the floor sharp at grazing angles
  readonly key: {
    readonly intensity: number;
    readonly direction: readonly [number, number, number]; // hall-local, light comes from here toward the origin
  };
  readonly hueBand: readonly [number, number]; // texture saturation over which a theme's hue shift fades in, grey stone below it stays
  readonly trimGlow: number; // emissive intensity of the glyph and line glow on the trim sheet
  readonly crystalGlow: number; // linear multiplier above 1, so bloom catches the bulbs
  readonly flameColor: number; // placeholder under the flame effect
  readonly veilOpacity: number;
  readonly haze: Omit<ShrineHaze, 'color'>;
  readonly hemisphere: { readonly intensity: number };
  readonly roughness: { readonly stone: number };
  readonly hazard: {
    readonly depth: number; // m above the fluid surface her feet count as in it
  };
  readonly bone: {
    readonly color: number;
    readonly roughness: number;
    readonly under: number; // albedo kept on faces turned down, the crevices and jaw undersides
    readonly glow: number; // self-lit share on faces turned up, so the bone stays pale under red light
    readonly stain: number; // 0 to 1 darkness of the painted blotches
  }; // the dragon skulls
  readonly marble: {
    readonly roughness: number; // polished floor slabs and stairs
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
  readonly lava: {
    readonly cell: number; // m, size of the rock islands and melt swirls
    readonly crust: number; // 0 to 1, higher leaves fewer rock islands and more open melt
    readonly flow: number; // m/s the surface drifts
    readonly boil: number; // rate the melt churns in place and bubbles rise
    readonly fall: number; // m/s the pours fall
    readonly relief: number; // bump height of the rocks and ripples
    readonly hot: number; // melt core colour
    readonly warm: number; // melt body colour
    readonly deep: number; // cooler red melt in the troughs
    readonly glow: number; // melt brightness; the lava skips tone mapping so it stays saturated
    readonly rock: number; // rock island albedo
    readonly rim: number; // glow on the rock edges, times the melt body
    readonly glowCut: number; // additive glow layer: melt brightness below this adds nothing
    readonly glowGain: number; // additive glow layer: strength of what it adds
  };
  readonly lavaSplash: {
    readonly size: number; // scale of the crown model where a pour lands, 1 is about 1.6 m across
    readonly embers: ShrineParticles; // round droplets thrown up from the landing in a short arc
  };
  readonly lavaSurface: {
    readonly emberSpots: number; // random spots on the lava that send up embers
    readonly embers: ShrineParticles; // per spot
    readonly bubbles: number;
    readonly bubbleSize: number; // m across at full swell
    readonly bubbleRate: number; // swell and pop cycles per second
  };
  readonly poison: {
    readonly cell: number; // m, size of the swirls and scum patches
    readonly flow: number; // m/s the surface drifts
    readonly boil: number; // rate the liquid churns
    readonly scum: number; // 0 to 1, higher leaves less scum floating on the liquid
    readonly relief: number; // bump height of the ripples and scum
    readonly roughness: number; // the open liquid, low so the hall lights glint on it
    readonly scumRoughness: number; // scum and splatter
    readonly deep: number; // dark liquid in the troughs
    readonly body: number; // liquid body
    readonly scumColor: number;
    readonly glow: number; // faint glow from deep in the liquid
    readonly glowStrength: number;
    readonly blob: number; // 0 to 1 of a pool's half size the puddle reaches before it breaks into specks
    readonly specks: number; // 0 to 1 cover of the splatter specks next to the puddle
    readonly speckScale: number; // specks per m
  };
  readonly poisonSurface: {
    readonly moatSpots: number; // random spots on the moat that send up fumes and bubbles
    readonly poolSpots: number; // spots per maze pool
    readonly maxPools: number; // pools the effect buffers leave room for
    readonly poolCore: number; // share of a pool's side, centred, that its spots land in, so nothing rises off the floor
    readonly fumes: ShrineParticles & {
      readonly color: number;
      readonly strength: number;
      readonly spread: number; // m the wisps scatter around their spot
    };
    readonly bubbles: {
      readonly perSpot: number; // bubbles clustered on each spot
      readonly size: { readonly min: number; readonly span: number }; // m radius at full swell, skewed small
      readonly rate: { readonly min: number; readonly span: number }; // swell and pop cycles per s
      readonly spread: number; // m a bubble may sit off its spot
      readonly lift: number; // m above the surface
      readonly color: number; // film tint
      readonly rim: number; // fresnel edge and pop ring
    };
  };
  readonly fluidVeil: FluidVeilConfig;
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
  readonly keepOut: number;
  readonly routeMargin: number;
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
  readonly coreLift: number; // 0 to 1 pull of the gather core toward the hot shade, never white
  readonly settle: number; // s the cover holds after the hall is built
  readonly gather: number; // s the motes swirl in before Inyo forms
  readonly gatherHandOff: number; // share of the gather after which Inyo starts forming
  readonly burn: {
    readonly hueTurn: number; // most the edge hue turns from the shrine's toward yellow, so red runs orange, green lime and blue cyan
    readonly hotLightness: number; // HSL lightness of that edge shade, kept off white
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
  readonly colors: Readonly<Record<RewardState, number>>; // screen and ring tint per state
}

export interface FluidVeilConfig {
  readonly opacity: number; // how much of the hall the murk hides with the camera under lava or poison
  readonly ease: number; // per s the veil closes on in or out as the camera crosses the surface
  readonly renderOrder: number; // after everything else in the hall
}
