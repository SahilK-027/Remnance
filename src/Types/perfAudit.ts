import type * as THREE from 'three';
import type { DebugTargets } from './debug';

export type DrawPass = 'screen' | 'shadow' | 'mirror';

export interface Draw {
  readonly part: string;
  readonly pass: DrawPass;
}

export type DrawTriangles = Record<DrawPass, number>;

export type DrawCall = (
  camera: THREE.Camera,
  scene: THREE.Scene | null, // null in the shadow pass
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  object: THREE.Object3D,
  group: THREE.GeometryGroup | null,
) => void;

export type DrawFilter = (draw: Draw) => boolean;

export interface PerfAuditTest {
  readonly label: string;
  readonly hides: DrawFilter | null; // null when the test lowers the resolution instead
}

export interface PerfAuditResult {
  readonly label: string;
  readonly savedMs: number;
}

export type PerfAuditSetup = Pick<
  DebugTargets,
  'gpuTimer' | 'renderer' | 'viewport' | 'quality' | 'world'
>;

export interface PerfAuditConfig {
  readonly settleMs: number;
  readonly settleFrames: number;
  readonly measureMs: number;
  readonly measureFrames: number;
  readonly testedParts: number;
  readonly alwaysTested: readonly string[];
  readonly noiseMs: number;
  readonly minListed: number;
}
