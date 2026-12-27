export type WindTrialState =
  | 'ready'
  | 'running'
  | 'shift'
  | 'failed'
  | 'passed';

export type WindSide = -1 | 1; // which way the wind blows along hall x

export interface WindRoundConfig {
  readonly marker: string;
  readonly x: number;
  readonly y: readonly [number, number];
  readonly radius: number;
  readonly wind: readonly [number, number];
  readonly chain: string;
  readonly pennant: string;
}

export interface WindRound {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
  readonly side: WindSide;
  readonly speed: number;
  readonly distance: number;
}

export interface WindRoll {
  readonly rounds: readonly WindRound[];
  readonly score: number; // unaided drift in target radii, summed over every arrow
}

export interface WindFanConfig {
  readonly side: WindSide;
  readonly marker: string;
  readonly blades: string;
  readonly gears: readonly [string, string];
}

export interface WindTrialConfig {
  readonly passScore: number;
  readonly rack: {
    readonly x: readonly number[];
    readonly y: number;
    readonly z: number;
    readonly spacing: number;
    readonly perRack: number;
  };
  readonly arrows: readonly number[];
  readonly ringScores: readonly number[]; // centre ring outward
  readonly mark: {
    readonly marker: string;
    readonly radius: number;
  };
  readonly minShotDistance: number; // m, shots loosed nearer than this to the target never score
  readonly driftPerWind: number; // sideways arrow speed per m/s of wind
  readonly band: readonly [number, number];
  readonly rolls: number;
  readonly turnChance: number;
  readonly gustStep: number;
  readonly windEase: number;
  readonly shotTimeout: number; // s, a shot that never lands is a miss
  readonly rounds: readonly WindRoundConfig[];
  readonly target: {
    readonly bob: number;
    readonly bobSpeed: number;
    readonly rim: number; // of the radius, the bronze edge that scores nothing
    readonly hitSlots: number;
    readonly colors: {
      readonly rings: readonly number[];
      readonly rim: number;
      readonly hit: number;
    };
  };
  readonly chains: {
    readonly ceiling: number; // m, hall-local height the chains hang from
    readonly lowerTime: number;
    readonly swing: number;
    readonly swingRate: number;
  };
  readonly fans: {
    readonly list: readonly WindFanConfig[];
    readonly spin: number;
    readonly gearRatio: readonly [number, number]; // gear turns per blade turn, signed
    readonly spinEase: number;
    readonly reach: number;
    readonly width: number;
    readonly push: number;
  };
  readonly windLines: {
    readonly count: number;
    readonly strands: readonly [number, number];
    readonly color: number;
    readonly fullWind: number;
    readonly interval: readonly [number, number];
    readonly mouth: number;
    readonly length: number;
    readonly spread: number;
    readonly floor: number;
    readonly sink: number;
    readonly thickness: number;
    readonly opacity: number;
    readonly duration: number;
  };
  readonly terminal: {
    readonly marker: string;
    readonly reach: number;
    readonly ring: {
      readonly radius: number;
      readonly lift: number;
      readonly color: number;
    };
    readonly prompts: {
      readonly ready: string;
      readonly running: string;
      readonly failed: string;
    };
    readonly colors: Readonly<Record<WindTrialState, number>>;
  };
}
