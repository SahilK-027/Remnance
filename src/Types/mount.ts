import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Input from '../Game/Core/Input';
import type Physics from '../Game/Core/Physics/Physics';
import type Player from '../Game/Entities/Player/Player';
import type NavGrid from '../Game/Sim/Navigation/NavGrid';
import type Mount from '../Game/Systems/Mount/Mount';
import type MountFollow from '../Game/Systems/Mount/MountFollow';
import type MountPath from '../Game/Systems/Mount/MountPath';
import type LandingDust from '../Game/World/Dust/LandingDust';
import type WildFire from '../Game/World/Fire/WildFire';
import type HeightField from '../Game/World/Terrain/HeightField';
import type WaterSpray from '../Game/World/Water/WaterSpray';
import type { TimeRange, TurnBendConfig } from './animals';
import type { FootSurface } from './audio';
import type { MountSave } from './save';
import type { FoeAim, FoeLock, FoeLook, FoeSpot, WolfBlow } from './wolves';

export type MountClip =
  | 'idle'
  | 'knockDown'
  | MountGait
  | MountBreak
  | MountTrick
  | MountAttack;

export type MountBreak = 'lookAround' | 'graze' | 'sit';

export type MountTrick = 'rear' | 'jump';

export type MountAttack = 'attackStand' | 'attackTrot' | 'attackGallop';

export type MountGait = 'walk' | 'trot' | 'gallop' | 'swim';

export interface MountGaitConfig {
  readonly stride: number; // m/s the hooves travel at normal playback, after scaling
  readonly minRate: number; // × slowest playback
  readonly maxRate: number; // × fastest playback, past it the hooves slide a little
  readonly beats: readonly number[];
}

export interface MountBreakConfig {
  readonly clip: MountBreak;
  readonly share: number;
}

export interface MountTrickConfig {
  readonly fade: number;
  readonly exitPhase: number; // share of the next gait's clip it hands over to
  readonly beats: readonly number[];
}

export interface MountTricksConfig {
  readonly rear: MountTrickConfig & { readonly braking: number };
  readonly jump: MountTrickConfig & {
    readonly minSpeed: number;
    readonly acceleration: number;
    readonly distance: number;
    readonly runUp: number;
    readonly clears: number;
    readonly maxStep: number;
  };
}

export interface MountAttackConfig extends MountTrickConfig {
  readonly rate: number; // × playback
  readonly strides: number; // strides of the rider's clip in one attack
  readonly strike: readonly [number, number];
  readonly speed: number;
  readonly stop: number; // from the wolf's middle he slows down at
  readonly lock: FoeLock & { readonly arc: number }; // arc in rad either side of where he faces
  readonly shove: number;
  readonly isToss: boolean;
}

export interface MountCombatConfig {
  readonly attacks: Readonly<Record<MountAttack, MountAttackConfig>>;
  readonly aim: FoeAim & {
    readonly reach: number; // a wolf farther than this is walked up to, even from a standstill
  };
  readonly blow: { readonly ahead: number; readonly radius: number };
  readonly body: { readonly half: number; readonly gap: number };
  readonly immune: number;
  readonly knockDown: {
    readonly bites: number;
    readonly time: number;
    readonly wakeHealth: number;
    readonly fade: number;
  };
  readonly heal: { readonly after: number; readonly every: number };
}

export interface MountLegConfig {
  readonly front: 1 | -1;
  readonly left: 1 | -1;
  readonly bones: readonly [string, string, string];
  readonly sole: readonly string[];
}

export interface RiderPoseConfig {
  readonly legSpread: number;
  readonly hands: readonly [number, number, number];
  readonly handTilt: number;
}

export interface MountPrint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly heading: number;
  readonly length: number;
  readonly width: number;
  readonly speed: number;
}

export interface MountFollowConfig {
  readonly startPast: number;
  readonly checkEvery: number;
  readonly retryAfter: number;
  readonly lost: {
    readonly past: number;
    readonly below: number;
    readonly after: number;
  };
  readonly warpPast: number;
  readonly slot: { readonly side: number; readonly back: number };
  readonly paceWithin: number;
  readonly promptAfter: number;
  readonly speed: number;
  readonly acceleration: number;
}

export type MountFollowStep = 'stay' | 'setOff' | 'warp';

export interface MountConfig {
  readonly name: string;
  readonly scale: number;
  readonly ahead: number;
  readonly clips: Readonly<Partial<Record<MountClip, string>>>;
  readonly interactRadius: number;
  readonly seat: readonly [number, number, number];
  readonly seatBone: string;
  readonly rider: RiderPoseConfig | null;
  readonly speed: {
    readonly trot: number;
    readonly gallop: number;
    readonly swim: number;
    readonly wade: number;
    readonly turning: number;
  };
  readonly stamina: {
    readonly max: number;
    readonly gallopDrain: number;
    readonly regenDelay: number;
    readonly regenRate: number;
    readonly exhaustedRegenScale: number;
  };
  readonly acceleration: number;
  readonly braking: number;
  readonly turnRate: { readonly slow: number; readonly fast: number };
  readonly turnEase: number;
  readonly lean: number;
  readonly gaits: Readonly<Record<MountGait, MountGaitConfig>>;
  readonly tricks: MountTricksConfig | null;
  readonly combat: MountCombatConfig | null;
  readonly legs: readonly MountLegConfig[];
  readonly prints: {
    readonly shape: 'hoof' | 'paw';
    readonly band: number;
    readonly size: number;
    readonly depth: number;
  };
  readonly dust: { readonly from: number };
  readonly spray: {
    readonly minDepth: number;
    readonly strength: { readonly min: number; readonly max: number };
    readonly carry: number;
    readonly plunge: {
      readonly strength: number;
      readonly ahead: number;
      readonly side: number;
    };
  };
  readonly roam: {
    readonly pause: TimeRange;
    readonly steps: { readonly min: number; readonly range: number };
    readonly radius: number;
    readonly arc: number;
    readonly speed: number;
    readonly creep: number;
    readonly ease: number;
    readonly turn: number;
    readonly giveUp: number;
    readonly dryness: number;
    readonly waitNear: number;
    readonly faceWithin: number;
    readonly faceChance: number;
    readonly look: { readonly within: number; readonly arc: number };
    readonly idlePause: TimeRange;
  };
  readonly follow: MountFollowConfig | null; // null for one who waits to be called
  readonly walkBelow: number;
  readonly startsInTrot: boolean; // skips the walk when he is ridden off
  readonly trotBelow: number;
  readonly gaitMargin: number;
  readonly fade: number;
  readonly breakFade: number;
  readonly breaks: {
    readonly alone: readonly MountBreakConfig[];
    readonly ridden: readonly MountBreakConfig[];
  };
  readonly idlePause: TimeRange;
  readonly riderRestCycle: number;
  readonly floatDepth: number;
  readonly wadeDepth: number;
  readonly body: {
    readonly width: number;
    readonly height: number;
    readonly length: number;
    readonly centre: number;
  };
  readonly feetSpan: number;
  readonly feetSide: number;
  readonly maxLift: number;
  readonly levelOff: {
    readonly spread: number;
    readonly delay: number;
    readonly speed: number;
    readonly reach: number;
    readonly giveUp: number;
  };
  readonly call: {
    readonly hintPast: number;
    readonly answerAfter: number;
    readonly reach: number;
    readonly radii: readonly number[];
    readonly seenReach: number;
    readonly limit: number;
    readonly slowing: number;
    readonly grace: number;
    readonly hurries: number;
    readonly lostPast: number;
    readonly nearRadii: readonly number[];
    readonly seenPast: number;
    readonly searches: number;
    readonly goalSnap: number;
    readonly stopAt: number;
    readonly gallopPast: number;
    readonly easeRate: number;
    readonly corner: number;
    readonly replan: number;
    readonly stuckAfter: number;
    readonly avoid: number;
    readonly stuckWithin: number;
    readonly moves: number;
  };
  readonly heightRate: number;
  readonly settleRate: number;
  readonly maxPitch: number;
  readonly path: {
    readonly nose: number;
    readonly sides: number;
    readonly rayHeights: readonly number[];
    readonly floorNormal: number;
    readonly stepUp: number;
    readonly sample: number;
    readonly maxRise: number;
    readonly maxDrop: number;
    readonly bank: { readonly height: number; readonly reach: number };
    readonly detours: readonly number[];
    readonly minClear: number;
    readonly seaRadius: number;
  };
  readonly shore: {
    readonly directions: number;
    readonly step: number;
    readonly reach: number;
    readonly searches: number;
    readonly retry: number;
    readonly rest: number;
    readonly speed: number;
    readonly easeRate: number;
  };
  readonly dismount: {
    readonly side: number;
    readonly back: number;
    readonly maxStep: number;
  };
  readonly promptAfter: number;
  readonly animateWithin: number;
  readonly startDistance: number;
  readonly cameraDrop: number;
  readonly isCameraSteady: boolean;
  readonly bend: TurnBendConfig;
}

export interface MountFoot {
  readonly along: number;
  readonly side: number;
  ground: number;
  lift: number;
}

export interface MountCourse {
  yaw: number;
  distance: number;
}

export interface MountCallSetup {
  readonly config: MountConfig;
  readonly player: Player;
  readonly path: MountPath;
  readonly navGrid: NavGrid;
  readonly camera: THREE.Camera;
  readonly follow: MountFollow | null;
}

export interface MountTracksSetup {
  readonly mount: Mount;
  readonly config: MountConfig;
  readonly prints: readonly (TrackPrinter | null)[];
  readonly dust: LandingDust | null;
  readonly spray: WaterSpray | null;
  readonly surfaceAt: (x: number, y: number, z: number) => FootSurface;
}

export interface TrackPrinter {
  addPaw(
    x: number,
    z: number,
    heading: number,
    length: number,
    width: number,
    gait: number,
    depth: number,
  ): void;
  addHoof(
    x: number,
    z: number,
    heading: number,
    length: number,
    width: number,
    depth: number,
  ): void;
}

export interface MountWoundsSave {
  readonly bites: number; // hearts lost
  readonly restLeft: number; // until he recovers, 0 while on his feet
}

export interface MountHealth {
  readonly health: number; // bites he can still take
  readonly most: number;
}

export interface MountEvents {
  mounted: undefined;
  dismounted: undefined;
  reared: undefined;
  jumped: undefined;
  landed: undefined;
  called: undefined;
  answered: undefined;
  unreachable: undefined;
  step: { x: number; y: number; z: number; strength: number };
  printed: MountPrint;
  plunged: number;
  attacked: undefined;
  struck: WolfBlow;
  bitten: undefined;
  spooked: undefined;
  knockedDown: undefined;
}

export interface MountKeepOut {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

export interface MountPathSetup {
  readonly config: MountConfig;
  readonly physics: Physics;
  readonly heightField: HeightField;
  readonly player: Player;
  readonly shrines: readonly MountKeepOut[];
}

export interface MountWarpSetup {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly group: THREE.Object3D;
  readonly model: THREE.Object3D;
  readonly length: number;
  readonly pixelHeight: () => number;
}

export interface MountSetup {
  readonly config: MountConfig;
  readonly scene: THREE.Scene;
  readonly physics: Physics;
  readonly input: Input;
  readonly player: Player;
  readonly heightField: HeightField;
  readonly shrines: readonly MountKeepOut[];
  readonly model: GLTF;
  readonly navGrid: NavGrid;
  readonly fire: WildFire;
  readonly camera: THREE.PerspectiveCamera;
  readonly pixelHeight: () => number;
  readonly save: MountSave | null;
  readonly isOut: boolean;
  readonly isOpen: (x: number, z: number) => boolean;
  readonly findFoe: (look: FoeLook, aim: FoeAim) => FoeSpot | null;
}
