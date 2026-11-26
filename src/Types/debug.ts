import type Assets from '../Game/Core/Assets';
import type Input from '../Game/Core/Input';
import type Pause from '../Game/Core/Pause';
import type Pointer from '../Game/Core/Pointer';
import type Renderer from '../Game/Core/Renderer';
import type Time from '../Game/Core/Time';
import type Save from '../Game/Save/Save';
import type Lighting from '../Game/World/Lighting';

export interface DebugTargets {
  readonly time: Time;
  readonly save: Save;
  readonly input: Input;
  readonly pointer: Pointer;
  readonly pause: Pause;
  readonly assets: Assets;
  readonly renderer: Renderer;
  readonly lighting: Lighting;
}
