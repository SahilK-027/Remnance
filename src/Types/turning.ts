export interface TurnState {
  yaw: number;
  yawVelocity: number; // rad/s
  headingX: number; // smoothed wanted heading, NaN until first set
  headingZ: number;
}

export interface TurnConfig {
  readonly turnRate: number; // rad/s, top body turn speed
  readonly turnGain: number; // rad/s of turn per rad off the heading, eases in with no overshoot
  readonly turnAccel: number; // rad/s², turns build up and ease off
  readonly headingSmooth: number; // s, smoothing of the wanted heading
}
