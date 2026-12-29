import type * as THREE from 'three';
import type Bonkie from '../Game/Entities/Bonkies/Bonkie';
import type { Wolf, WolfShield } from './wolves';

export type PetFoe = Wolf | Bonkie;

export interface FoeHolder {
  readonly isAble: boolean;
  readonly yaw: number;
  readonly speed: number;
  readonly shield: WolfShield | null; // a long body is bitten along its side
  place(into: THREE.Vector3): void;
  takeBite(): boolean;
}
