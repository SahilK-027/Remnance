import type Assets from '../Game/Core/Assets';
import type GpuTimer from '../Game/Core/GpuTimer';
import type Input from '../Game/Core/Input';
import type Pause from '../Game/Core/Pause';
import type Physics from '../Game/Core/Physics/Physics';
import type Pointer from '../Game/Core/Pointer';
import type Quality from '../Game/Core/Quality';
import type Renderer from '../Game/Core/Renderer';
import type Time from '../Game/Core/Time';
import type Viewport from '../Game/Core/Viewport';
import type Bats from '../Game/Entities/Bats/Bats';
import type BeachCritters from '../Game/Entities/BeachCritters/BeachCritters';
import type Bees from '../Game/Entities/Bees/Bees';
import type Blood from '../Game/Entities/Blood/Blood';
import type Forage from '../Game/Entities/Forage/Forage';
import type Herons from '../Game/Entities/Herons/Herons';
import type Kiro from '../Game/Entities/Kiro/Kiro';
import type Koi from '../Game/Entities/Koi/Koi';
import type Mavi from '../Game/Entities/Pets/Mavi';
import type Reva from '../Game/Entities/Pets/Reva';
import type Shio from '../Game/Entities/Pets/Shio/Shio';
import type Player from '../Game/Entities/Player/Player';
import type Pronghorns from '../Game/Entities/Pronghorns/Pronghorns';
import type Rabbits from '../Game/Entities/Rabbits/Rabbits';
import type HandTorch from '../Game/Entities/Torch/HandTorch';
import type TorchSwitch from '../Game/Entities/Torch/TorchSwitch';
import type WildWolves from '../Game/Entities/Wolves/WildWolves';
import type PostFx from '../Game/PostFx/PostFx';
import type Save from '../Game/Save/Save';
import type Archery from '../Game/Systems/Archery/Archery';
import type Boat from '../Game/Systems/Boat/Boat';
import type Glider from '../Game/Systems/Glider/Glider';
import type Horse from '../Game/Systems/Horse/Horse';
import type HurdleTrial from '../Game/Systems/HurdleTrial/HurdleTrial';
import type Inventory from '../Game/Systems/Inventory/Inventory';
import type Lessons from '../Game/Systems/Lessons/Lessons';
import type Loadout from '../Game/Systems/Loadout/Loadout';
import type RegionUnlock from '../Game/Systems/RegionUnlock/RegionUnlock';
import type RingTrial from '../Game/Systems/RingTrial/RingTrial';
import type ShrineKeys from '../Game/Systems/ShrineKeys/ShrineKeys';
import type SpringPads from '../Game/Systems/SpringPads/SpringPads';
import type TravelTracker from '../Game/Systems/Travel/TravelTracker';
import type Chests from '../Game/World/Chests/Chests';
import type RegionBorders from '../Game/World/Regions/RegionBorders';
import type ShrineHall from '../Game/World/Shrines/ShrineHall';
import type World from '../Game/World/World';
import type { RewardId } from './chests';

export interface DebugTargets {
  readonly time: Time;
  readonly save: Save;
  readonly quality: Quality;
  readonly viewport: Viewport;
  readonly gpuTimer: GpuTimer;
  readonly input: Input;
  readonly pointer: Pointer;
  readonly pause: Pause;
  readonly assets: Assets;
  readonly renderer: Renderer;
  readonly postFx: PostFx;
  readonly physics: Physics;
  readonly world: World;
}

export type Traveller = Pick<Player, 'position' | 'teleport'>; // Inyo, with Kiro warping after

export interface PlayerDebugTargets {
  player: Player;
  archery: Archery;
  boat: Boat;
  horse: Horse;
  glider: Glider;
  springPads: SpringPads;
  ringTrial: RingTrial;
  hurdleTrial: HurdleTrial;
  bees: Bees;
  koi: Koi;
  herons: Herons | null;
  forage: Forage;
  rabbits: Rabbits;
  pronghorns: Pronghorns;
  wolves: WildWolves;
  kiro: Kiro;
  beachCritters: BeachCritters;
  bats: Bats;
  mavi: Mavi;
  reva: Reva;
  shio: Shio;
  loadout: Loadout;
  regionUnlock: RegionUnlock;
  borders: RegionBorders;
  blood: Blood;
  shrineHall: () => ShrineHall | null; // the open shrine hall
  chests: Chests;
  lessons: Lessons;
  showCard: (id: RewardId) => void; // previews a reward card without the chest
  playEnding: () => void; // plays the ending and credits
  travel: TravelTracker;
  inventory: Inventory;
  shrineKeys: ShrineKeys;
  handTorch: HandTorch;
  torchSwitch: TorchSwitch;
  toggleScope: () => void;
}
