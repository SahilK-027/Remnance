export interface StateClock<State extends number> {
  state: State;
  elapsed: number;
}
