import type { TurnConfig, TurnState } from '../../../Types/turning';
import { shortestAngle } from '../../Utils/angle';

const MIN_HEADING = 1e-6; // squared length below which the smoothed heading has no direction

export function createTurnState(yaw = 0): TurnState {
  return { yaw, yawVelocity: 0, headingX: Number.NaN, headingZ: Number.NaN };
}

export function smoothHeading(
  state: TurnState,
  wantedYaw: number,
  delta: number,
  smoothTime: number,
  exact = false,
): number {
  const wantedX = Math.sin(wantedYaw);
  const wantedZ = Math.cos(wantedYaw);
  if (exact || !Number.isFinite(state.headingX)) {
    state.headingX = wantedX;
    state.headingZ = wantedZ;
  } else {
    const share = 1 - Math.exp(-delta / smoothTime);
    state.headingX += (wantedX - state.headingX) * share;
    state.headingZ += (wantedZ - state.headingZ) * share;
  }
  const lengthSquared =
    state.headingX * state.headingX + state.headingZ * state.headingZ;
  return lengthSquared > MIN_HEADING
    ? Math.atan2(state.headingX, state.headingZ)
    : wantedYaw;
}

export function accelerateTurn(
  state: TurnState,
  offset: number,
  delta: number,
  config: TurnConfig,
  rateScale = 1,
): void {
  const maxRate = config.turnRate * rateScale;
  const wantedRate = Math.min(
    maxRate,
    Math.max(-maxRate, offset * config.turnGain),
  );
  const step = config.turnAccel * delta;
  state.yawVelocity += Math.min(
    step,
    Math.max(-step, wantedRate - state.yawVelocity),
  );
}

export function turnToward(
  state: TurnState,
  goalYaw: number,
  delta: number,
  config: TurnConfig,
  rateScale = 1,
): number {
  const offset = shortestAngle(state.yaw, goalYaw);
  accelerateTurn(state, offset, delta, config, rateScale);
  state.yaw += state.yawVelocity * delta;
  return offset;
}

export function capTurn(yaw: number, goalYaw: number, maxStep: number): number {
  return (
    yaw + Math.max(-maxStep, Math.min(maxStep, shortestAngle(yaw, goalYaw)))
  );
}
