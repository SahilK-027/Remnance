import type Renderer from '../Game/Core/Renderer';
import type Time from '../Game/Core/Time';

export interface DebugTargets {
  readonly time: Time;
  readonly renderer: Renderer;
}
