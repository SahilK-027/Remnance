# State machine

Every animal runs its behaviour as a set of numbered states, with shared helpers in `Game/Sim/Behaviour/stateMachine.ts`.

## Concepts used

- **Numbered states**: each animal lists its states in one `as const` object, and its state type is the union of those numbers.
- **State clock**: a `StateClock` holds the current state and the seconds spent in it.
- **Exhaustive switch**: the animal's update switches over its state, and lint fails when a state has no case.

## 1. States

An animal declares its states once, for example `{ graze: 0, wander: 1, flee: 2 }`, and a type from its values. Numbers keep order meaningful: a check like "at most alert" compares states directly.

## 2. Clock

`createStateClock` starts in a state with zero time. `tickState` adds the frame's delta, once per update before the switch. `enterState` sets a new state and resets the time, so checks like "circle after 10 s of stalking" read `elapsed` directly.

Work that belongs to one animal's state change, such as clearing its path timer or playing a sting, stays in that animal's own setter, which calls `enterState`. Countdown timers that a state sets for itself, such as a graze length, stay on the animal.
