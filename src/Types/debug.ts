import type Input from '../Game/Core/Input';
import type Renderer from '../Game/Core/Renderer';
import type Time from '../Game/Core/Time';

export interface DebugTargets {
  readonly time: Time;
  readonly input: Input;
  readonly renderer: Renderer;
}
