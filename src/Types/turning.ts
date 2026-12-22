export interface TurnState {
  yaw: number;
  yawVelocity: number;
  headingX: number; // smoothed wanted heading, NaN until first set
  headingZ: number;
}

export interface TurnConfig {
  readonly turnRate: number;
  readonly turnGain: number; // rad/s of turn per rad off the heading, eases in with no overshoot
  readonly turnAccel: number;
  readonly headingSmooth: number;
}
