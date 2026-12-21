import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Physics from '../Game/Core/Physics/Physics';
import type Player from '../Game/Entities/Player/Player';
import type NavGrid from '../Game/Sim/Navigation/NavGrid';
import type Horse from '../Game/Systems/Horse/Horse';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { TrialTally } from './trialTally';

export interface HurdleSpot {
  readonly x: number;
  readonly z: number;
  readonly yaw: number; // rad, one of the two ways over it
}

export interface HurdlePost {
  readonly offset: number; // m from the middle
  readonly halfWidth: number;
  readonly halfHeight: number;
  readonly halfDepth: number;
}

export interface HurdleTrialConfig {
  readonly timeLimit: number; // s
  readonly urgentUnder: number; // s left at which the timer turns
  readonly countdown: number; // s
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
  readonly horse: Horse;
  readonly heightField: HeightField;
  readonly navGrids: readonly NavGrid[]; // every grid that must route round the hurdles
  readonly model: GLTF;
}

export interface HurdlesSave {
  readonly best: number | null; // s, fastest win
}

export type HurdleTrialPhase =
  | 'idle'
  | 'countdown'
  | 'running'
  | 'over' // the result is on screen, controls locked
  | 'resetting'; // the view goes dark before he stands at the gate again

export type HurdleGuide =
  | 'locked' // no Horo yet
  | 'call' // Horo is far off
  | 'mount' // Horo stands beside her
  | 'gate' // riding him, not yet at the gate
  | 'ready'; // riding him at the gate

export type HurdleFailure = 'time' | 'dismounted' | 'left';

export interface HurdleTrialEvents {
  counted: number; // whole seconds left of the countdown
  started: null;
  cleared: TrialTally;
  completed: TrialTally & {
    readonly time: number; // s
    readonly isFirst: boolean;
    readonly isRecord: boolean; // faster than every run before
  };
  failed: TrialTally & {
    readonly time: number; // s
    readonly reason: HurdleFailure;
  };
  closed: null; // the result was answered
  returned: { readonly yaw: number }; // back at the gate, still dark
  cancelled: null; // she got off during the countdown
  visit: { readonly spot: THREE.Vector3; readonly yaw: number };
}
