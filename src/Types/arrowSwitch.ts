import type { ArrowKind } from './archery';

export interface ArrowSwitchState {
  readonly equipped: ArrowKind;
  readonly unlocked: ReadonlySet<ArrowKind>;
}

export interface ArrowSwitchEvents {
  picked: ArrowKind;
  opened: undefined;
}
