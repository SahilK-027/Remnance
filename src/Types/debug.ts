import type Assets from '../Game/Core/Assets';
import type Input from '../Game/Core/Input';
import type Pause from '../Game/Core/Pause';
import type Physics from '../Game/Core/Physics/Physics';
import type Pointer from '../Game/Core/Pointer';
import type Renderer from '../Game/Core/Renderer';
import type Time from '../Game/Core/Time';
import type PostFx from '../Game/PostFx/PostFx';
import type Save from '../Game/Save/Save';
import type World from '../Game/World/World';

export interface DebugTargets {
  readonly time: Time;
  readonly save: Save;
  readonly input: Input;
  readonly pointer: Pointer;
  readonly pause: Pause;
  readonly assets: Assets;
  readonly renderer: Renderer;
  readonly postFx: PostFx;
  readonly physics: Physics;
  readonly world: World;
}
