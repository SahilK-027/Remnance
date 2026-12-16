import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Input from '../Game/Core/Input';
import type Player from '../Game/Entities/Player/Player';
import type HeightField from '../Game/World/Terrain/HeightField';

export type Vector3Tuple = readonly [number, number, number];

export interface GliderTrailConfig {
  readonly points: number;
  readonly lifetime: number;
  readonly width: number;
  readonly minSegment: number;
  readonly opacity: number;
  readonly lengthFadePow: number;
  readonly speedFadeLow: number;
  readonly speedFadeHigh: number;
  readonly speedFadeRate: number;
  readonly headFade: number;
  readonly headWidth: number;
  readonly headTaper: number;
}

export interface GliderConfig {
  readonly launchMinAltitude: number;
  readonly launchUpVelocity: number;
  readonly launchForwardVelocity: number;
  readonly launchMaxTime: number;
  readonly minDeployClearance: number;
  readonly landClearance: number;
  readonly landArmMargin: number;
  readonly touchdownClearance: number;
  readonly landArmTime: number;
  readonly cooldownTime: number;
  readonly cooldownRatio: number;
  readonly forwardSpeed: number;
  readonly minSpeed: number;
  readonly sinkRate: number;
  readonly minSink: number;
  readonly diveSpeedBonus: number;
  readonly diveSinkBonus: number;
  readonly flareSpeedPenalty: number;
  readonly flareSinkReduction: number;
  readonly turnRate: number;
  readonly controlLerp: number;
  readonly blockedSpeedShare: number;
  readonly blockedTime: number;
  readonly avoidTime: number;
  readonly stuckTime: number;
  readonly avoidTurnRate: number;
  readonly avoidSpeedShare: number;
  readonly bankAngle: number;
  readonly playerBankFactor: number;
  readonly bankLerp: number;
  readonly pitchAngle: number;
  readonly deployBlendTime: number;
  readonly canopyOpenTime: number;
  readonly canopyStowTime: number;
  readonly modelYawOffset: number;
  readonly handBones: readonly [string, string];
  readonly attach: {
    readonly position: Vector3Tuple;
    readonly rotation: Vector3Tuple;
    readonly scale: number;
  };
  readonly trail: GliderTrailConfig;
}

export interface GliderParams {
  forwardSpeed: number;
  sinkRate: number;
  turnRate: number;
  bankAngle: number;
  launchMinAltitude: number;
  launchUpVelocity: number;
  minDeployClearance: number;
  attachPosition: [number, number, number];
  attachScale: number;
}

export interface GliderTrailParams {
  tipTrim: [number, number, number]; // right tip, x mirrored on the left
  width: number;
  lifetime: number;
  speedFadeLow: number;
  speedFadeHigh: number;
  opacity: number;
}

export interface GliderSetup {
  scene: THREE.Scene;
  input: Input;
  player: Player;
  heightField: HeightField;
  camera: THREE.Camera;
  model: GLTF;
}

export interface GliderTrailSetup {
  scene: THREE.Scene;
  rig: THREE.Object3D;
}
