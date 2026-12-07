import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Input from '../Game/Core/Input';
import type Physics from '../Game/Core/Physics/Physics';
import type Player from '../Game/Entities/Player/Player';
import type HeightField from '../Game/World/Terrain/HeightField';
import type ToonRipples from '../Game/World/Water/ToonRipples';
import type { BoatSave } from './save';

export type OarPose = 'rest' | 'seated' | 'paddle';

export interface OarTransform {
  position: [number, number, number];
  rotation: [number, number, number]; // rad
  scale: number; // world scale, the same size in every pose
}

export interface OarTransformConfig {
  readonly position: readonly [number, number, number];
  readonly rotation: readonly [number, number, number];
  readonly scale: number;
}

export interface BoatWakeConfig {
  readonly regionSize: number;
  readonly targetSize: number;
  readonly sternOffset: number;
  readonly stampRadius: number;
  readonly fadeTime: number;
  readonly spreadSpeed: number;
  readonly diffusion: number;
  readonly yOffset: number;
  readonly opacity: number;
  readonly foamScale: number;
  readonly foamColor: string;
  readonly fadeInRate: number;
  readonly fadeOutRate: number;
}

export interface BoatConfig {
  readonly position: readonly [number, number];
  readonly startYaw: number;
  readonly scale: number;
  readonly modelYawOffset: number;
  readonly interactRadius: number;
  readonly exitSideOffset: number;
  readonly acceleration: number;
  readonly maxSpeed: number;
  readonly reverseSpeedFactor: number;
  readonly drag: number;
  readonly turnRate: number;
  readonly minWaterDepth: number;
  readonly stopSpeed: number;
  readonly colliderWidthScale: number;
  readonly hullFriction: number;
  readonly floatOffset: number;
  readonly bobAmplitude: number;
  readonly bobFrequency: number;
  readonly sitOffset: readonly [number, number, number];
  readonly seatYawOffset: number;
  readonly paddleStopDelay: number;
  readonly oarBone: string;
  readonly oarGripOffset: readonly [number, number, number];
  readonly oarPoseBlend: number;
  readonly oarHand: OarTransformConfig;
  readonly oarSeated: OarTransformConfig;
  readonly oarRest: OarTransformConfig;
  readonly wake: BoatWakeConfig;
}

export interface BoatParams {
  acceleration: number;
  maxSpeed: number;
  drag: number;
  turnRate: number;
  sitOffset: [number, number, number];
  seatYawOffset: number;
}

export interface OarParams {
  blend: number; // s
  rest: OarTransform;
  seated: OarTransform;
  paddle: OarTransform;
}

export interface BoatWakeParams {
  opacity: number;
  foamScale: number;
  foamColor: string;
  yOffset: number;
  fadeTime: number;
  spreadSpeed: number;
  diffusion: number;
  stampRadius: number;
}

export interface BoatEvents {
  boarded: undefined;
}

export interface BoatSetup {
  readonly scene: THREE.Scene;
  readonly physics: Physics;
  readonly input: Input;
  readonly player: Player;
  readonly heightField: HeightField;
  readonly ripples: ToonRipples | null;
  readonly boat: GLTF;
  readonly oar: GLTF;
  readonly save: BoatSave | null;
  readonly regionAt: (x: number, z: number) => number;
  readonly isRegionUnlocked: (region: number) => boolean;
  readonly isBorderOpen: (from: number, to: number) => boolean;
}

export interface BoatOarSetup {
  readonly hull: THREE.Object3D;
  readonly player: Player;
  readonly model: THREE.Object3D;
  readonly hullScale: number;
}

export interface BoatWakeSetup {
  readonly scene: THREE.Scene;
  readonly ripples: ToonRipples | null;
}
