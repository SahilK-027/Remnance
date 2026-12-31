import type * as THREE from 'three';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { FootSurface } from './audio';
import type { RayHit } from './physics';

interface Range {
  readonly min: number;
  readonly max: number;
}

export interface LandingDustConfig {
  readonly enabled: boolean;
  readonly maxPuffs: number;
  readonly ringPool: number;
  readonly ringSegments: number;
  readonly ringLift: number;
  readonly fallbackColor: number;
  readonly dustLighten: number;
  readonly ringLighten: number;
  readonly litMul: number;
  readonly shadeMul: number;
  readonly grassSuppress: number;
  readonly grassShrink: number;
  readonly grassLift: number;
  readonly turf: number;
  readonly drag: number;
  readonly rise: number;
  readonly puffSpawnRadius: number;
  readonly landCarry: number;
  readonly puffCount: Range;
  readonly puffSpeed: Range;
  readonly puffSize: Range;
  readonly puffLife: Range;
  readonly ringMinStrength: number;
  readonly ringDiameter: Range;
  readonly ringDuration: Range;
  readonly wispMinStrength: number;
  readonly wispCount: Range;
  readonly billowMinStrength: number;
  readonly clumpMinStrength: number;
  readonly clumpSpread: number;
  readonly crownPool: number;
  readonly crownSegments: number;
  readonly crownStartRadius: number;
  readonly crownRadius: Range;
  readonly crownHeight: Range;
  readonly crownDuration: Range;
  readonly crownLumpsPerMeter: number;
  readonly jumpLandStrength: number;
  readonly jumpLandStrengthMoving: number;
  readonly kick: {
    readonly puffs: Range;
    readonly speed: Range;
    readonly size: Range;
    readonly life: Range;
    readonly spread: number;
    readonly amounts: Readonly<Record<FootSurface, number>>;
    readonly colors: Readonly<Record<FootSurface, number>>;
  };
  readonly minAirTime: number;
  readonly fallSpeed: Range;
  readonly fallStrengthMin: number;
  readonly glideLandStrength: number;
  readonly burstGap: number;
  readonly waterMargin: number;
}

export interface DustPlayer {
  readonly position: THREE.Vector3;
  readonly isGrounded: boolean;
  readonly isSwimming: boolean;
  readonly isCarried: boolean;
  readonly isGliding: boolean;
  readonly isAirborne: boolean;
  readonly isOnTerrain: boolean;
  readonly groundHit: RayHit;
  readonly rigidBody: { readonly body: { linvel(): THREE.Vector3Like } };
}

export type DustRelief = (offsetX: number, offsetZ: number) => number; // ground height at an offset from the landing spot, relative to it

export interface DustSnow {
  coverAt(x: number, z: number): number;
}

export interface LandingDustSetup {
  readonly scene: THREE.Scene;
  readonly renderer: THREE.WebGLRenderer;
  readonly heightField: HeightField;
  readonly terrainProbe: THREE.IUniform<number>;
  readonly surfaces: ReadonlyMap<number, FootSurface>; // by collider handle, floors that are not land
  readonly player: DustPlayer;
  readonly snow: () => DustSnow | null;
  readonly isInHall: () => boolean;
  readonly isInPool: (feet: THREE.Vector3) => boolean; // in the ruins basin, water throws no dust
}

export interface DustKick {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly heading: number;
  readonly strength: number;
  readonly surface: FootSurface;
}

export interface PuffSpawn {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly velocityX: number;
  readonly velocityY: number;
  readonly velocityZ: number;
  readonly life: number;
  readonly size: number;
  readonly kind: number; // 0 puff, 1 wisp
  readonly startScale: number;
  readonly stretch: number;
  readonly spin: number;
  readonly color: THREE.Color;
}

export interface DustDecal {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.Material;
  readonly progress: THREE.IUniform<number>;
  time: number;
  duration: number;
}

export interface LandingDustEvents {
  landed: number;
}
