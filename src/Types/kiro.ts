import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type WildWolves from '../Game/Entities/Wolves/WildWolves';
import type WolfBrain from '../Game/Entities/Wolves/WolfBrain';
import type NavGrid from '../Game/Sim/Navigation/NavGrid';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { TimeRange } from './animals';
import type { Wolf, WolfCoat, WolfDownedSave, WolfTarget } from './wolves';

export type KiroOrder = 'sic' | 'stay';
export type KiroPreyKind = 'rabbit' | 'crab' | 'turtle' | 'pronghorn';
export type KiroGait = 'Walk' | 'Trot' | 'Run';
export type KiroFightStep =
  | 'close'
  | 'circle'
  | 'rush'
  | 'windup'
  | 'lunge'
  | 'pin'
  | 'recover'
  | 'hurt'
  | 'back';
export type KiroWarpPhase = 'glow' | 'out' | 'trail' | 'in' | 'fade';

export interface KiroConfig {
  readonly slotBack: number; // m behind Inyo, level with her, never ahead
  readonly slotSide: number; // m to her right
  readonly headingFollow: number; // 1/s his line follows hers while running with her
  readonly startDistance: number; // m off his slot before he sets off while she stands
  readonly stopDistance: number; // m from the slot to settle, once she is slow
  readonly nearDistance: number; // m from her close enough to stand while she does
  readonly startSpeed: number; // m/s she moves faster than this and he sets off
  readonly catchUp: number; // m/s extra per m off his slot
  readonly boost: number; // m/s² extra acceleration on top of the wild wolves' body
  readonly maxSpeed: number; // m/s
  readonly teleportFar: number; // m, further with no way to run to her, he warps
  readonly farPatience: number; // s he runs for her from beyond teleportFar before warping anyway
  readonly teleportMax: number; // m, beyond this he warps at once
  readonly lostTime: number; // s stuck before he warps
  readonly cutOffTime: number; // s on ground parted from hers before he warps
  readonly lookAt: TimeRange; // s standing before a look round
  readonly lieAfter: number; // s standing before he lies down
  readonly sprintAbove: number; // m/s, Inyo faster than this is sprinting
  readonly sprintBurst: number; // s of Run when she breaks into a sprint
  readonly trotTop: number; // times the Trot clip speed, his fastest Trot
  readonly runBehind: number; // m behind his slot before he runs
  readonly runUntil: number; // m back within which he trots again
  readonly gaitUp: number; // s a Run is wanted before he breaks into it
  readonly gaitDown: number; // s before he eases back to a Trot
  readonly pivotFrom: number; // rad she is round before his body turns, less turns only his head
  readonly pivotRate: number; // rad/s coming round
  readonly pivotAccel: number; // rad/s²
  readonly turnWalk: number; // m/s forward while he comes round, a tight circle, never a spin
  readonly howl: {
    readonly chance: number; // per idle spell, at night
    readonly after: TimeRange; // s into the spell
    readonly gap: number; // s between howls
  };
  readonly getUpSpeed: number; // GetUp time scale when she sets off
  readonly appearRadius: number; // m, nearer and on screen he warps visibly
  readonly watchRadius: number; // m from him a wolf after Inyo is watched within
  readonly watchPivot: number; // rad off the wolf before his body turns to it
  readonly hp: number;
  readonly hitImmune: number; // s
  readonly regenDelay: number; // s out of a fight before he recovers
  readonly regenEvery: number; // s per hp
  readonly wornTime: number; // s lying worn out
  readonly ask: {
    readonly glance: TimeRange; // s into the alert his head is round to her
    readonly at: number; // s, Inyo is asked
    readonly answerTime: number; // s before Stay is taken
    readonly near: number; // m from her he only asks within
    readonly calm: number; // s without a threat before the next wolf is a new encounter
  };
  readonly guard: {
    readonly near: number; // m from Inyo a wolf commits within
    readonly kiroNear: number; // m from Kiro
    readonly leash: number; // m from Inyo it draws him off before he breaks away
    readonly cooldown: number; // s
  };
  readonly defend: {
    readonly radius: number; // m from Inyo to the wolf
    readonly leash: number; // m from Inyo before he breaks off
    readonly ring: number; // m circling the wolf
    readonly circleTime: TimeRange; // s between his attacks
    readonly circleSpeed: number; // m/s
    readonly runSpeed: number; // m/s
    readonly lungeFrom: number; // m
    readonly windupSpeed: number; // AttackStart time scale
    readonly reach: number; // m muzzle to the wolf at the end of his lunge
    readonly lock: number; // s before the lunge his aim locks
    readonly pinGap: number; // m past his head he holds a pinned wolf at
  };
  readonly hunt: {
    readonly range: number; // m from Inyo prey can be marked within
    readonly leash: number; // m from Inyo before he gives it up
    readonly aimCone: number; // rad off the crosshair that marks the aimed prey
    readonly scanEvery: number; // s
    readonly speed: number; // m/s
    readonly catch: number; // m
    readonly fear: number; // m prey bolts from him at
    readonly giveUp: number; // s chasing
    readonly lostTime: number; // s without a route before the trail is lost
    readonly dropAt: number; // m from Inyo he puts it down
    readonly carrySpeed: number; // m/s at most on the way back
    readonly carryRun: number; // m from her, further he runs with it
    readonly carryHeight: number; // times his height, where the body hangs
    readonly after: number; // s he stands over it looking up at her
    readonly mark: {
      readonly markSize: number; // times the screen height
      readonly markLift: Readonly<Record<KiroPreyKind, number>>; // m from the prey's feet to the mark's foot
      readonly bob: { readonly height: number; readonly speed: number }; // m, cycles per s
      readonly pulse: { readonly size: number; readonly speed: number }; // extra scale while chasing, cycles per s
    };
  };
  readonly errands: {
    readonly every: TimeRange; // s standing before the next
    readonly range: TimeRange; // m from Inyo he noses about at
    readonly sniffTime: TimeRange; // s nose down
    readonly preyLook: number; // m, a rabbit nearer he watches
    readonly lookTime: TimeRange; // s
  };
  readonly warp: {
    readonly glow: number; // s the body glows before it goes
    readonly out: number; // s dissolving up into sparks
    readonly trail: number; // s the sparks arc to her
    readonly in: number; // s forming from the feet up
    readonly fade: number; // s the glow fades
    readonly sparks: number; // particles in the pool
    readonly sparkSize: { readonly from: number; readonly to: number }; // m over a spark's life
    readonly sparkLife: TimeRange; // s
    readonly rates: {
      readonly out: number; // sparks per s leaving
      readonly trail: number;
      readonly in: number;
    };
  };
  readonly band: { readonly roughness: number };
  readonly shore: {
    readonly slotSnap: number; // m round a slot on unwalkable shore cells a walkable one is sought
    readonly herSnap: number; // m round Inyo, when none is near the slot
  };
  readonly herStand: number; // m round Inyo the patch she stands on is sought when her own cell is not walkable
  readonly minIsland: number; // cells, smaller patches of walkable ground are pockets he never stands in
  readonly cross: {
    readonly max: number; // m, an open border nearer than this he trots across instead of warping
    readonly minAboveWater: number; // m of ground above the water on the strip
    readonly maxSlope: number; // rise per m step on the strip
    readonly borderStrip: number; // m either side of a border the strip needs no nav cell
    readonly trotScale: number; // Trot time scale while crossing
    readonly turnRate: number; // rad/s
  };
  readonly tameRadius: number; // m from the downed wolf the tame and finish keys work within
  readonly tameHeight: number; // m apart in height they still work within
}

export interface KiroPrey {
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface KiroPreySource {
  liveNear(x: number, z: number, radius: number, out: KiroPrey[]): void;
  isLive(prey: KiroPrey): boolean;
  killBy(prey: KiroPrey, isCarried: boolean): void;
  isCorpse(prey: KiroPrey): boolean;
  carryTo?(prey: KiroPrey, x: number, y: number, z: number, yaw: number): void; // left out by prey too big to carry
  dropHere?(prey: KiroPrey): void;
  setPredator(x: number, z: number, radius: number): void;
  clearPredator(): void;
}

export interface KiroQuarry {
  readonly kind: KiroPreyKind;
  readonly source: KiroPreySource;
  readonly prey: KiroPrey;
}

export interface KiroHunt {
  readonly quarry: KiroQuarry;
  time: number; // s since it began or since the catch
  lostTime: number; // s without a route
  doneTime: number; // s left standing over it after the drop
  isCarrying: boolean;
}

export interface KiroFight {
  readonly wolf: Wolf;
  step: KiroFightStep;
  time: number; // s in this step
  duration: number; // s this step lasts
  direction: number; // 1 or -1 round the ring
  yaw: number; // lunge heading
  isGuard: boolean; // one bite then back to her
  pinX: number;
  pinZ: number;
}

export interface KiroAsk {
  readonly pack: object; // the pack (or lone wolf) the question is about
  time: number; // s
  isPut: boolean; // the question went out to Inyo
}

export interface KiroErrand {
  readonly kind: 'sniff' | 'prey';
  readonly x: number;
  readonly z: number;
  readonly look: KiroPrey | null; // the rabbit he watches
  time: number; // s left
  walkTime: number; // s walking to the spot
  isThere: boolean;
  isDown: boolean; // nose down
}

export interface KiroSave {
  readonly isTamed: boolean;
  readonly coat: WolfCoat | null;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly hasWaitedOnShore: boolean;
  readonly downed: WolfDownedSave | null;
}

export interface KiroSetup {
  readonly scene: THREE.Scene;
  readonly heightField: HeightField;
  readonly navGrid: NavGrid;
  readonly wolves: WildWolves;
  readonly brain: WolfBrain;
  readonly target: WolfTarget;
  readonly band: GLTF;
  readonly bandTexture: THREE.Texture;
  readonly markSeenTexture: THREE.Texture;
  readonly markChaseTexture: THREE.Texture;
  readonly camera: THREE.PerspectiveCamera;
  readonly prey: readonly (readonly [KiroPreyKind, KiroPreySource])[]; // rabbits first, the nearest-prey fallback skips pronghorn
  readonly isBowOut: () => boolean;
  readonly isAiming: () => boolean;
  readonly pixelHeight: () => number; // drawing buffer height in px
  readonly save: KiroSave | null;
}

export interface KiroEvents {
  tamed: undefined;
  finished: undefined; // the downed wolf was put down instead
  worn: undefined;
  fed: undefined;
  health: number; // hp left
  waitsOnShore: undefined; // the first boat ride
  asked: boolean; // a wolf noticed Inyo, true for a pack; answer with sic or stay
  lostTrail: undefined;
}
