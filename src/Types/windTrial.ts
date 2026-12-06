export type WindTrialState =
  | 'ready'
  | 'running'
  | 'shift'
  | 'failed'
  | 'passed';

export type WindSide = -1 | 1; // which way the wind blows along hall x

export interface WindRoundConfig {
  readonly marker: string; // hall marker of the modelled target, its z is the round's distance
  readonly x: number; // m, furthest the target hangs off the lane centre
  readonly y: readonly [number, number]; // m, target centre height range
  readonly radius: number; // m, scoring face
  readonly wind: readonly [number, number]; // m/s
  readonly chain: string; // hall part the target hangs from
  readonly pennant: string; // hall part clamped on the chain
}

export interface WindRound {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
  readonly side: WindSide;
  readonly speed: number; // m/s
  readonly distance: number; // m from the mark to the target
}

export interface WindRoll {
  readonly rounds: readonly WindRound[];
  readonly score: number; // unaided drift in target radii, summed over every arrow
}

export interface WindFanConfig {
  readonly side: WindSide; // the wind this fan makes
  readonly marker: string; // fan centre on the wall
  readonly blades: string;
  readonly gears: readonly [string, string];
}

export interface WindTrialConfig {
  readonly passScore: number;
  readonly arrows: readonly number[]; // per round
  readonly ringScores: readonly number[]; // centre ring outward
  readonly mark: {
    readonly marker: string;
    readonly radius: number; // m, shots count from inside it
  };
  readonly minShotDistance: number; // m, shots loosed nearer than this to the target never score
  readonly driftPerWind: number; // sideways arrow speed per m/s of wind
  readonly band: readonly [number, number]; // accepted roll difficulty
  readonly rolls: number; // candidates tried before the closest is kept
  readonly turnChance: number; // 0 to 1, the wind flips side between rounds
  readonly gustStep: number; // m/s, least change of speed between arrows
  readonly windEase: number; // per s
  readonly shotTimeout: number; // s, a shot that never lands is a miss
  readonly rounds: readonly WindRoundConfig[];
  readonly target: {
    readonly bob: number; // m
    readonly bobSpeed: number; // rad/s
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
    readonly lowerTime: number; // s
    readonly swing: number; // rad, most a pennant turns into the wind
    readonly swingRate: number; // per s
  };
  readonly fans: {
    readonly list: readonly WindFanConfig[];
    readonly spin: number; // rad/s per m/s of wind
    readonly gearRatio: readonly [number, number]; // gear turns per blade turn, signed
    readonly spinEase: number; // per s
    readonly reach: number; // m from the wall Inyo feels the fan
    readonly width: number; // m along the wall either side of the fan centre
    readonly push: number; // m/s per m/s of wind at the wall
  };
  readonly windLines: {
    readonly count: number; // ribbons in flight at most
    readonly strands: readonly [number, number]; // ribbons per burst at light and full wind
    readonly color: number; // muted warm air, never white
    readonly fullWind: number; // m/s at which ribbons leave most often
    readonly interval: readonly [number, number]; // s between bursts at full and at light wind
    readonly mouth: number; // m, radius on the fan face ribbons start from
    readonly length: number; // m a ribbon runs across the hall
    readonly spread: number; // m of wander by the ribbon's end
    readonly floor: number; // m, height ribbons sink toward
    readonly sink: number; // 0 to 1, share of the drop to the floor height
    readonly thickness: number; // m at full wind
    readonly opacity: number;
    readonly duration: number; // s per ribbon at light wind
  };
  readonly terminal: {
    readonly marker: string;
    readonly reach: number; // m from the terminal foot it answers
    readonly prompts: {
      readonly ready: string;
      readonly running: string;
      readonly failed: string;
    };
    readonly colors: Readonly<Record<WindTrialState, number>>;
  };
}
