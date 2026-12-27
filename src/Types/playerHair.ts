import type * as THREE from 'three';

export interface HairSpringConfig {
  readonly stiffness: number;
  readonly damping: number;
  readonly reach: number;
  readonly inward: number;
  readonly sag: number;
}

export interface PlayerHairConfig {
  readonly headBone: string;
  readonly anchor: readonly [number, number, number];
  readonly maxDelta: number;
  readonly stepTime: number;
  readonly jumpDistance: number;
  readonly velocityRate: number;
  readonly maxPull: number;
  readonly mid: HairSpringConfig;
  readonly tip: HairSpringConfig;
  readonly tipLead: number;
  readonly drag: number;
  readonly pull: number;
  readonly weight: number;
  readonly gust: {
    readonly waves: readonly {
      readonly rate: number;
      readonly share: number;
    }[];
    readonly crossLag: number;
    readonly along: number;
    readonly across: number;
    readonly up: number;
    readonly forward: number;
  };
  readonly breeze: {
    readonly perWind: number;
    readonly max: number;
    readonly steady: number;
    readonly along: number;
    readonly across: number;
    readonly up: number;
  };
  readonly upShare: number;
  readonly backShare: number;
  readonly wave: {
    readonly size: number;
    readonly perSpeed: number;
    readonly rate: number;
    readonly ratePerSpeed: number;
    readonly maxSpeed: number;
    readonly waterShare: number;
  };
}

export interface HairAir {
  readonly velocity: THREE.Vector3; // of her head
  readonly pull: THREE.Vector3;
  readonly breeze: THREE.Vector3; // way the wind blows, its length its strength
  readonly turn: THREE.Quaternion; // rest pose to the world
  time: number;
}

export interface HairWind {
  readonly direction: THREE.Vector2;
  readonly speed: number;
}
