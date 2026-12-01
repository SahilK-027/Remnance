import type { StateClock } from '../../../Types/stateMachine';

export function createStateClock<State extends number>(
  state: State,
): StateClock<State> {
  return { state, elapsed: 0 };
}

export function enterState<State extends number>(
  clock: StateClock<State>,
  state: State,
): void {
  clock.state = state;
  clock.elapsed = 0;
}

export function tickState<State extends number>(
  clock: StateClock<State>,
  delta: number,
): void {
  clock.elapsed += delta;
}
