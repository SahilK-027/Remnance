import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Koi from '../Game/Entities/Koi/Koi';
import type NavGrid from '../Game/Sim/Navigation/NavGrid';
import type FightView from '../Game/Systems/FightView/FightView';
import type WildFire from '../Game/World/Fire/WildFire';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { FootPrintsConfig, TimeRange, TurnBendConfig } from './animals';
import type { WolfPawSink } from './wolves';

export type ShioClip =
  | 'idle'
  | 'excited'
  | 'eat'
  | 'run'
  | 'sitDown'
  | 'sitIdle'
  | 'sitUp'
  | 'swim'
  | 'dive';
export type ShioMovingClip = 'run' | 'swim' | 'dive';

export interface ShioConfig {
  readonly length: number;
  readonly furBrightness: number;
  readonly bend: TurnBendConfig;
  readonly feet: FootPrintsConfig & {
    readonly prints: { readonly depth: number };
  };
  readonly clipSpeed: Readonly<Record<ShioMovingClip, number>>;
  readonly maxTimeScale: Readonly<Record<ShioMovingClip, number>>; // past this the feet slide
  readonly wanderSpeed: number;
  readonly slotSide: number;
  readonly slotBack: number; // behind her, never ahead
  readonly headingFollow: number;
  readonly slotTurnRate: number;
  readonly startSpeed: number;
  readonly startDistance: number;
  readonly stopDistance: number;
  readonly nearDistance: number;
  readonly catchUp: number; // m/s extra per m off his slot
  readonly maxSpeed: number;
  readonly aside: { readonly walk: number; readonly hurry: number };
  readonly minGap: number; // never closer to Inyo
  readonly headingSmooth: number;
  readonly turnGain: number;
  readonly turnRate: number;
  readonly turnAccel: number;
  readonly acceleration: number;
  readonly deceleration: number;
  readonly rateEase: number;
  readonly pivotFrom: number;
  readonly pivotRate: number;
  readonly pivotAccel: number;
  readonly turnWalk: number;
  readonly dive: {
    readonly angle: number;
    readonly rate: number;
    readonly minSpeed: number;
    readonly pitchEase: number;
  };
  readonly fastSwim: {
    readonly above: number;
    readonly boost: number;
    readonly depth: number;
  };
  readonly warpDistance: number;
  readonly farWarp: number;
  readonly afterGlide: number;
  readonly swimDepth: number;
  readonly surfaceSink: number;
  readonly errands: {
    readonly every: TimeRange;
    readonly range: TimeRange;
    readonly sniffTime: TimeRange;
  };
  readonly sitAfter: number;
  readonly hunt: {
    readonly range: number;
    readonly nearRange: number;
    readonly markLift: number;
    readonly scanEvery: number;
    readonly speed: number;
    readonly minDepth: number;
    readonly maxDepth: number;
    readonly catchDistance: number;
    readonly dive: ShioSlope;
    readonly rise: ShioSlope;
    readonly mouth: { readonly forward: number; readonly down: number };
    readonly dropDistance: number;
    readonly bringGiveUp: number;
    readonly giveUp: number; // time without a catch
    readonly dropGap: number;
    readonly backOff: number;
    readonly after: number;
    readonly bringPace: number;
    readonly wriggle: {
      readonly rate: number;
      readonly roll: number;
      readonly yaw: number;
    };
  };
  readonly nav: {
    readonly minIsland: number;
    readonly slotSnap: number;
    readonly herSnap: number;
    readonly herStand: number;
    readonly onGround: number;
    readonly holdMoved: number;
    readonly stuckFrom: number;
    readonly settleBlocked: number;
    readonly settleMoved: number;
    readonly settleWithin: number;
    readonly otherRegion: number;
    readonly offGridMin: number;
    readonly cutOffTime: number;
    readonly apartHeight: number;
  };
}

export interface ShioSlope {
  readonly angle: number;
  readonly rate: number;
}

export type ShioHuntPhase = 'chase' | 'bring' | 'surface';

export interface ShioTarget {
  readonly position: THREE.Vector3;
  readonly facing: number;
  readonly isSwimming: boolean;
  readonly isGliding: boolean;
  readonly isBowOut: boolean;
}

export interface ShioEvents {
  spooked: THREE.Vector3Like;
}

export interface ShioSetup {
  readonly scene: THREE.Scene;
  readonly model: GLTF;
  readonly heightField: HeightField;
  readonly navGrid: NavGrid;
  readonly player: ShioTarget;
  readonly fightView: FightView;
  readonly koi: Koi;
  readonly fire: WildFire;
  readonly pawSink: WolfPawSink;
  readonly markSeenTexture: THREE.Texture;
  readonly markChaseTexture: THREE.Texture;
  readonly camera: THREE.PerspectiveCamera;
  readonly pixelHeight: () => number; // drawing buffer height in px
}

export interface ShioBody {
  x: number;
  y: number;
  z: number;
  yaw: number;
  yawRate: number;
  speed: number;
  pitch: number; // nose down positive
  isInWater: boolean;
  diveDepth: number;
  diveWanted: number;
  wantedYaw: number;
  wantedSpeed: number;
  headingX: number; // smoothed wanted heading, NaN when unset
  headingZ: number;
  stuckTime: number;
  look: number;
}

export interface InyoSense {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  speed: number;
  facing: number;
  slowFacing: number; // followed at slotTurnRate, NaN until first sensed
  lastX: number;
  lastZ: number;
}
