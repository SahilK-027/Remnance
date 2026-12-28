import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Physics from '../Game/Core/Physics/Physics';
import type Player from '../Game/Entities/Player/Player';
import type NavGrid from '../Game/Sim/Navigation/NavGrid';
import type Mount from '../Game/Systems/Mount/Mount';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { TrialTally } from './trialTally';

export interface HurdleSpot {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export interface HurdlePost {
  readonly offset: number;
  readonly halfWidth: number;
  readonly halfHeight: number;
  readonly halfDepth: number;
}

export interface HurdleTrialConfig {
  readonly region: number;
  readonly timeLimit: number;
  readonly urgentUnder: number;
  readonly countdown: number;
  readonly start: HurdleSpot & { readonly radius: number };
  readonly flag: HurdleSpot;
  readonly hurdles: readonly HurdleSpot[];
  readonly bar: {
    readonly halfWidth: number;
    readonly top: number;
    readonly halfDepth: number;
  };
  readonly post: HurdlePost;
  readonly gatePost: HurdlePost;
  readonly pole: { readonly radius: number; readonly halfHeight: number };
  readonly sink: number;
  readonly gap: number;
  readonly navRadius: number;
  readonly clear: {
    readonly flash: number;
    readonly hold: number;
    readonly ease: number;
  };
  readonly clearColor: number;
  readonly gilding: number;
  readonly wave: {
    readonly size: number;
    readonly rate: number;
    readonly folds: number;
  };
  readonly restartAfter: number;
  readonly answerAfter: number;
  readonly fade: number;
  readonly guideNear: number;
  readonly areaMargin: number;
  readonly cullDistance: number;
  readonly plate: {
    readonly size: number;
    readonly stretch: number;
    readonly middle: number;
    readonly halfWidth: number;
    readonly halfHeight: number;
    readonly border: number;
    readonly title: string;
    readonly titleY: number;
    readonly timeY: number;
    readonly font: string;
    readonly timeFont: string;
    readonly colors: {
      readonly ground: string;
      readonly edge: string;
      readonly time: string;
    };
  };
  readonly chest: string;
}

export interface HurdleTrialSetup {
  readonly scene: THREE.Scene;
  readonly physics: Physics;
  readonly player: Player;
  readonly horse: Mount;
  readonly isHorseEarned: () => boolean;
  readonly heightField: HeightField;
  readonly navGrids: readonly NavGrid[]; // every grid that must route round the hurdles
  readonly model: GLTF;
}

export interface HurdlesSave {
  readonly best: number | null;
}

export type HurdleTrialPhase =
  | 'idle'
  | 'countdown'
  | 'running'
  | 'over'
  | 'resetting';

export type HurdleGuide =
  | 'locked'
  | 'away'
  | 'call'
  | 'mount'
  | 'gate'
  | 'ready';

export type HurdleFailure = 'time' | 'dismounted' | 'left';

export interface HurdleTrialEvents {
  counted: number;
  started: null;
  cleared: TrialTally;
  completed: TrialTally & {
    readonly time: number;
    readonly isFirst: boolean;
    readonly isRecord: boolean;
  };
  failed: TrialTally & {
    readonly time: number;
    readonly reason: HurdleFailure;
  };
  closed: null;
  returned: { readonly yaw: number };
  cancelled: null;
  visit: { readonly spot: THREE.Vector3; readonly yaw: number };
}
