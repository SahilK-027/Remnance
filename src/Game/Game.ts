import * as THREE from 'three';
import { ACHIEVEMENTS } from '../Config/achievements';
import { ARCHERY } from '../Config/archery';
import { ARRIVAL } from '../Config/arrival';
import {
  LATE_ASSETS,
  LATE_RETRY,
  MAZE_TRIAL_ASSETS,
  PATH_TRIAL_ASSETS,
  SHRINE_HALL_ASSETS,
  START_ASSETS,
} from '../Config/assets';
import { BEAR_SOUNDS, HORSE_SOUNDS, MUSIC } from '../Config/audio';
import { BEAR } from '../Config/bear';
import { BONE } from '../Config/bone';
import { BONKIES } from '../Config/bonkies';
import { BUFFS } from '../Config/buffs';
import { CARD_PICTURES } from '../Config/cardPictures';
import { CHESTS } from '../Config/chests';
import { DAY_NIGHT } from '../Config/dayNight';
import { DEER_ROLE } from '../Config/deer';
import { EAGLE } from '../Config/eagle';
import { ENDING } from '../Config/ending';
import { FIRE } from '../Config/fire';
import { FORAGE } from '../Config/forage';
import { HORSE } from '../Config/horse';
import { FIELD_NOTICES, OBJECTIVE, REGION_CARD } from '../Config/hud';
import { HURDLE_TRIAL } from '../Config/hurdleTrial';
import { KEY_BINDINGS } from '../Config/input';
import { FOOD } from '../Config/inventory';
import {
  INVENTORY_ARROWS,
  INVENTORY_MENU,
  INVENTORY_OUTFITS,
} from '../Config/inventoryMenu';
import { LESSONS } from '../Config/lessons';
import { LOADER } from '../Config/loader';
import { MASKS } from '../Config/masks';
import { NAVIGATION } from '../Config/navigation';
import {
  KIRO_OUTFIT_TEXTURES,
  OUTFIT_TEXTURES,
  OUTFITS,
} from '../Config/outfits';
import { MAVI, MAVI_FLIGHT, REVA_FLIGHT } from '../Config/pets';
import { PHOTO } from '../Config/photo';
import { ITEM_TAG, PICKUP_GLINT } from '../Config/pickups';
import { PLAYER } from '../Config/player';
import { POOL_WATER } from '../Config/poolWater';
import { QUALITY_OPTIONS } from '../Config/quality';
import { REGION_NAG, REGIONS } from '../Config/regions';
import { RING_TRIAL } from '../Config/ringTrial';
import { SAVE_DEFAULTS } from '../Config/save';
import { SCARE } from '../Config/scare';
import { SCOPE } from '../Config/scope';
import { SHRINE_COACH, TRIAL_COACH } from '../Config/shrineHud';
import { SHRINE_KEYS } from '../Config/shrineKeys';
import {
  SHRINE_HALL,
  SHRINE_HALLS,
  SHRINE_THEMES,
  SHRINES,
} from '../Config/shrines';
import { SPIRES } from '../Config/spires';
import { STICK } from '../Config/stick';
import { SWORD } from '../Config/sword';
import { TITLE_SCREEN } from '../Config/titleScreen';
import { TOOL_WHEEL } from '../Config/toolWheel';
import { TREE_CROWNS } from '../Config/treeCrowns';
import { VILLAGES } from '../Config/villages';
import { WATER } from '../Config/water';
import { WIND_TRIAL } from '../Config/windTrial';
import { WOLVES } from '../Config/wolves';
import { YUTA, YUTA_TALK } from '../Config/yuta';
import type { EarnedOutfit } from '../Types/achievements';
import type { AnalyticsProps } from '../Types/analytics';
import type { ArrowBrush } from '../Types/archery';
import type { AssetId, LateGroup } from '../Types/assets';
import type {
  MountSoundsConfig,
  MusicStage,
  SoundName,
  SoundPosition,
} from '../Types/audio';
import type { BlockableItem, BlockState } from '../Types/blocked';
import type { BuffId } from '../Types/buffs';
import type { ChestSpot, RewardId } from '../Types/chests';
import type { ControlHintsView } from '../Types/controlHints';
import type { DayPreset } from '../Types/dayNight';
import type { EndingStats } from '../Types/ending';
import type { ObjectiveView, PetCallView, PetRestView } from '../Types/hud';
import type {
  GuideFlag,
  InventoryCategory,
  InventoryWorld,
  QuickFood,
} from '../Types/inventory';
import type { CompletionCounts, QuestId } from '../Types/journey';
import type { OutfitAsset, OutfitId, WeaponId } from '../Types/loadout';
import type { MaskId, MaskInfo } from '../Types/masks';
import type { MountConfig, MountSetup } from '../Types/mount';
import type { BirdFlightConfig } from '../Types/pets';
import type { PhotoCaption, PhotoDetail } from '../Types/photo';
import type { ItemSpot } from '../Types/pickups';
import type { QualityTier } from '../Types/quality';
import type { QuickFoodLook } from '../Types/quickEat';
import type { ScopeLook } from '../Types/scope';
import type { Season } from '../Types/seasons';
import type {
  ShrineHallLayout,
  ShrineHallName,
  ShrineTrialHost,
  ShrineTrialSource,
} from '../Types/shrines';
import type { StickLevel } from '../Types/stick';
import type { SwitcherId, SwitcherList, SwitcherPick } from '../Types/switcher';
import type {
  SwordBlow,
  SwordFoe,
  SwordForm,
  SwordSetup,
  SwordSwung,
} from '../Types/sword';
import type { AudioSave, MinimapMode, SaveSummary } from '../Types/systemMenu';
import type { TabActivity, TabState } from '../Types/tabTitle';
import type { TitleNote } from '../Types/titleScreen';
import type {
  WheelItemId,
  WheelItemView,
  WheelViews,
} from '../Types/toolWheel';
import type { TravelMilestone } from '../Types/travel';
import type { FoeAim, FoeLook, FoeSpot, WolfPawSink } from '../Types/wolves';
import type { YutaTestVisit } from '../Types/yuta';
import type Analytics from './Analytics/Analytics';
import { loadStats } from './Analytics/loadStats';
import PerfSampler from './Analytics/PerfSampler';
import AmbienceMixer from './Audio/AmbienceMixer';
import AnimalBreaths from './Audio/AnimalBreaths';
import EventSounds from './Audio/EventSounds';
import FireSound from './Audio/FireSound';
import HallSounds from './Audio/HallSounds';
import Mixer from './Audio/Mixer';
import MountSounds from './Audio/MountSounds';
import Music from './Audio/Music';
import MusicDirector from './Audio/MusicDirector';
import PetSounds from './Audio/PetSounds';
import PlayerSounds from './Audio/PlayerSounds';
import SoundEngine from './Audio/SoundEngine';
import WallSounds from './Audio/WallSounds';
import Assets from './Core/Assets';
import Camera from './Core/Camera';
import GpuTimer from './Core/GpuTimer';
import Input from './Core/Input';
import Pause from './Core/Pause';
import Physics from './Core/Physics/Physics';
import Pointer from './Core/Pointer';
import Quality from './Core/Quality';
import Renderer from './Core/Renderer';
import { warmShaders } from './Core/shaderWarmUp';
import Time from './Core/Time';
import UnseenDraws from './Core/UnseenDraws';
import Viewport from './Core/Viewport';
import type Debug from './Debug/Debug';
import {
  setTestProgress,
  shrineFromUrl,
  standByShrine,
} from './Debug/shrineTest';
import BearEyes from './Entities/Animals/BearEyes';
import Bats from './Entities/Bats/Bats';
import BeachCritters from './Entities/BeachCritters/BeachCritters';
import Bees from './Entities/Bees/Bees';
import Blood from './Entities/Blood/Blood';
import Bonkies from './Entities/Bonkies/Bonkies';
import DeerHerds from './Entities/Deer/DeerHerds';
import Ducks from './Entities/Ducks/Ducks';
import Eagles from './Entities/Eagle/Eagles';
import Forage from './Entities/Forage/Forage';
import Herons from './Entities/Herons/Herons';
import Kiro from './Entities/Kiro/Kiro';
import Koi from './Entities/Koi/Koi';
import BirdWalls from './Entities/Pets/BirdWalls';
import FlightBounds from './Entities/Pets/FlightBounds';
import Mavi from './Entities/Pets/Mavi';
import PetLeader from './Entities/Pets/PetLeader';
import Reva from './Entities/Pets/Reva';
import Shio from './Entities/Pets/Shio/Shio';
import { findSafeSpawn } from './Entities/Player/findSafeSpawn';
import Player from './Entities/Player/Player';
import PlayerBurn from './Entities/Player/PlayerBurn';
import PlayerMask from './Entities/Player/PlayerMask';
import PlayerSwim from './Entities/Player/PlayerSwim';
import Rabbits from './Entities/Rabbits/Rabbits';
import HandTorch from './Entities/Torch/HandTorch';
import TorchSwitch from './Entities/Torch/TorchSwitch';
import WildWolves from './Entities/Wolves/WildWolves';
import LoadingSteps from './Loader/LoadingSteps';
import PostFx from './PostFx/PostFx';
import Save from './Save/Save';
import NavGrid from './Sim/Navigation/NavGrid';
import Regions from './Sim/Regions/Regions';
import Achievements from './Systems/Achievements/Achievements';
import AimControl from './Systems/Archery/AimControl';
import Archery from './Systems/Archery/Archery';
import Arrival from './Systems/Arrival/Arrival';
import Boat from './Systems/Boat/Boat';
import Exploration from './Systems/Exploration/Exploration';
import FightView from './Systems/FightView/FightView';
import Glider from './Systems/Glider/Glider';
import HazardRecovery from './Systems/HazardRecovery/HazardRecovery';
import HurdleTrial from './Systems/HurdleTrial/HurdleTrial';
import { hurdleObjective } from './Systems/HurdleTrial/hurdleObjective';
import Cooking from './Systems/Inventory/Cooking';
import Eating from './Systems/Inventory/Eating';
import Inventory from './Systems/Inventory/Inventory';
import Lessons from './Systems/Lessons/Lessons';
import { countCompletion } from './Systems/Levels/countCompletion';
import LevelTracker from './Systems/Levels/LevelTracker';
import Loadout from './Systems/Loadout/Loadout';
import { giveReward, takeReward } from './Systems/Loadout/rewards';
import Markers from './Systems/Markers/Markers';
import GroundMasks from './Systems/Masks/GroundMasks';
import Mount from './Systems/Mount/Mount';
import MountTracks from './Systems/Mount/MountTracks';
import {
  callBlock,
  callBlockText,
  itemBlock,
  itemBlockText,
} from './Systems/Notices/blockedText';
import { lockedLandText } from './Systems/Notices/lockedLandText';
import ObjectiveTracker from './Systems/Objective/ObjectiveTracker';
import PulledFoe from './Systems/PetDefence/PulledFoe';
import Album from './Systems/Photo/Album';
import PhotoMode from './Systems/Photo/PhotoMode';
import ItemTag from './Systems/Pickups/ItemTag';
import PickupGlints from './Systems/Pickups/PickupGlints';
import RegionUnlock from './Systems/RegionUnlock/RegionUnlock';
import Rescue from './Systems/Rescue/Rescue';
import RingTrial from './Systems/RingTrial/RingTrial';
import Scope from './Systems/Scope/Scope';
import type ScopeSpotter from './Systems/Scope/ScopeSpotter';
import ShrineKeys from './Systems/ShrineKeys/ShrineKeys';
import ShrineTravel from './Systems/ShrineTravel/ShrineTravel';
import SpringPads from './Systems/SpringPads/SpringPads';
import GroundSticks from './Systems/Sword/GroundSticks';
import { isFoeNearer } from './Systems/Sword/isFoeNearer';
import StickAir from './Systems/Sword/StickAir';
import StickGuide from './Systems/Sword/StickGuide';
import Sword from './Systems/Sword/Sword';
import SwordControl from './Systems/Sword/SwordControl';
import SwordSlash from './Systems/Sword/SwordSlash';
import { firstStickText, stickCountText } from './Systems/Sword/stickTexts';
import Trail from './Systems/Trail/Trail';
import TravelTracker from './Systems/Travel/TravelTracker';
import VillageTitles from './Systems/VillageTitles/VillageTitles';
import YutaVisit from './Systems/YutaTalk/YutaVisit';
import { yutaStage } from './Systems/YutaTalk/yutaStage';
import ArrowChip from './UI/ArrowChip/ArrowChip';
import Blackout from './UI/Blackout/Blackout';
import BuffBar from './UI/BuffBar/BuffBar';
import CalendarPopup from './UI/CalendarPopup/CalendarPopup';
import CalendarRing from './UI/CalendarRing/CalendarRing';
import ControlHints from './UI/ControlHints/ControlHints';
import Crosshair from './UI/Crosshair/Crosshair';
import DeathScreen from './UI/DeathScreen/DeathScreen';
import Ending from './UI/Ending/Ending';
import Hearts from './UI/Hearts/Hearts';
import Hud from './UI/Hud/Hud';
import HurdleHud from './UI/HurdleHud/HurdleHud';
import Intro from './UI/Intro/Intro';
import FoodModels from './UI/Inventory/FoodModels';
import InventoryMenu from './UI/Inventory/InventoryMenu';
import LessonTab from './UI/LessonTab/LessonTab';
import LevelBadge from './UI/LevelBadge/LevelBadge';
import LevelUp from './UI/LevelUp/LevelUp';
import MainLoader from './UI/MainLoader/MainLoader';
import MainMap from './UI/MainMap/MainMap';
import MenuButton from './UI/MenuButton/MenuButton';
import MapRegions from './UI/Minimap/MapRegions';
import Minimap from './UI/Minimap/Minimap';
import Notices from './UI/Notices/Notices';
import Objective from './UI/Objective/Objective';
import PetCall from './UI/PetCall/PetCall';
import PetHealth from './UI/PetHealth/PetHealth';
import { petHealthView, petRestView } from './UI/PetHealth/petViews';
import PetRest from './UI/PetRest/PetRest';
import PhotoView from './UI/PhotoView/PhotoView';
import ProgressPanel from './UI/ProgressPanel/ProgressPanel';
import QualityPicker from './UI/QualityPicker/QualityPicker';
import QuickEat from './UI/QuickEat/QuickEat';
import RegionNag from './UI/RegionNag/RegionNag';
import ScopeView from './UI/ScopeView/ScopeView';
import ShrineHud from './UI/ShrineHud/ShrineHud';
import ShrineLoader from './UI/ShrineLoader/ShrineLoader';
import ShrinePrompt from './UI/ShrinePrompt/ShrinePrompt';
import StaminaWheel from './UI/StaminaWheel/StaminaWheel';
import StatusBar from './UI/StatusBar/StatusBar';
import Switcher from './UI/Switcher/Switcher';
import SystemMenu from './UI/SystemMenu/SystemMenu';
import TabTitle from './UI/TabTitle/TabTitle';
import TalkBox from './UI/TalkBox/TalkBox';
import TitleScreen from './UI/TitleScreen/TitleScreen';
import ToolSlot from './UI/ToolSlot/ToolSlot';
import ToolWheel from './UI/ToolWheel/ToolWheel';
import TrialCount from './UI/TrialCount/TrialCount';
import { isDebugMode } from './Utils/debugMode';
import { consoleNote, consoleSetup, gpuLabel } from './Utils/gameConsole';
import { gameLevel } from './Utils/gameProgress';
import { firstGeometry } from './Utils/gltf';
import { gpuTier } from './Utils/gpuTier';
import { keyLabel } from './Utils/keyLabel';
import { nearestVillage } from './Utils/nearestVillage';
import { nextFrame } from './Utils/nextFrame';
import { nightShare } from './Utils/nightShare';
import { seasonOfDay } from './Utils/season';
import { shrineName } from './Utils/shrineName';
import Chests from './World/Chests/Chests';
import LandingDust from './World/Dust/LandingDust';
import AnimalFires from './World/Fire/AnimalFires';
import { parsePlacement } from './World/Placement/parsePlacement';
import { isHallName } from './World/Shrines/isHallName';
import MazeTrial from './World/Shrines/Maze/MazeTrial';
import { placeShapes } from './World/Shrines/placeShapes';
import PathTrial from './World/Shrines/RememberedPath/PathTrial';
import ShrineHall from './World/Shrines/ShrineHall';
import ShrineRehearsal from './World/Shrines/ShrineRehearsal';
import ShrineWarmUp from './World/Shrines/ShrineWarmUp';
import WindTrial from './World/Shrines/WindTrial/WindTrial';
import type HeightField from './World/Terrain/HeightField';
import PlayerSplashes from './World/Water/PlayerSplashes';
import Waterline from './World/Water/Waterline';
import World from './World/World';

export default class Game {
  private static readonly AUDIO_STEP_MAX = 0.1;
  private static readonly SAVE_INTERVAL = 1;
  private static readonly HALL_NAMES: readonly ShrineHallName[] =
    Object.keys(SHRINE_HALLS).filter(isHallName);
  private static readonly WOLF_SEEN_LIFT = 0.6;

  private readonly time: Time;
  private readonly save: Save;
  private readonly renderer: Renderer;
  private readonly quality: Quality;
  private readonly viewport: Viewport;
  private readonly input: Input;
  private readonly pointer: Pointer;
  private readonly pause: Pause;
  private readonly assets: Assets;
  private mainLoader: MainLoader | null;
  private loaderFade: Promise<void> | null; // done once the loader is off the screen
  private qualityPicker: QualityPicker | null; // built while loading, until the player has chosen
  private intro: Intro | null;
  private ending: Ending | null;
  private readonly tabTitle: TabTitle;
  private readonly analytics: Analytics;
  private readonly perfSampler: PerfSampler;
  private readonly hazardSound: THREE.Vector3;
  private readonly titleScreen: TitleScreen;
  private readonly testShrine: ShrineHallName | null; // ?mode=debug&shrine=, always null for players
  private readonly hadSave: boolean;
  private readonly camera: Camera;
  private readonly physics: Physics;
  private readonly world: World;
  private readonly postFx: PostFx;
  private readonly unseenDraws: UnseenDraws;
  private readonly emptyFocus: THREE.Vector3;
  private readonly steadyFocus: THREE.Vector3; // Inyo's position with a floating rock's bob taken out, so the camera holds still
  private player: Player | null;
  private archery: Archery | null;
  private aimControl: AimControl | null;
  private readonly swordControl: SwordControl;
  private sword: Sword | null;
  private stick: Sword | null;
  private isWeaponWaiting: boolean; // back in hand once both hands are free
  private groundSticks: GroundSticks | null;
  private groundMasks: GroundMasks | null;
  private playerMask: PlayerMask | null;
  private stickAir: StickAir | null;
  private stickGuide: StickGuide | null;
  private swordSlash: SwordSlash | null;
  private readonly firstGroups: readonly LateGroup[]; // late assets this save needs from the start
  private lateTimer: number; // retry of the late assets that failed
  private bees: Bees | null;
  private koi: Koi | null;
  private herons: Herons | null;
  private ducks: Ducks | null;
  private forage: Forage | null;
  private rabbits: Rabbits | null;
  private deer: DeerHerds | null;
  private wolves: WildWolves | null;
  private bonkies: Bonkies | null;
  private bone: Sword | null;
  private kiro: Kiro | null;
  private bats: Bats | null;
  private mavi: Mavi | null;
  private eagles: Eagles | null;
  private shio: Shio | null;
  private reva: Reva | null;
  private readonly torchSwitch: TorchSwitch;
  private handTorch: HandTorch | null;
  private loadout: Loadout | null;
  private wornAsset: OutfitAsset | null; // outfit texture on Inyo, null for the starting outfit
  private regionUnlock: RegionUnlock | null;
  private beachCritters: BeachCritters | null;
  private blood: Blood | null;
  private landingDust: LandingDust | null;
  private playerSplashes: PlayerSplashes | null;
  private poolSplashes: PlayerSplashes | null; // in the ruins basin and the Blue Shrine
  private glints: PickupGlints | null;
  private readonly lastRustle: THREE.Vector3; // where a tree last shook, so one hit rustles once
  private lastRustleTime: number;
  private isWarming: boolean; // shaders compiling in parallel after load, frames skipped
  private boat: Boat | null;
  private arrival: Arrival | null; // from loading a new game until she stands on the beach
  private horse: Mount | null;
  private bear: Mount | null;
  private readonly bearEyes: BearEyes;
  private readonly mountTracks: MountTracks[];
  private swimGrid: NavGrid | null;
  private kiroGrid: NavGrid | null; // like the wild animals' grid, with houses closed and the ruins hall open
  private mountGrid: NavGrid | null; // the swimmers' grid with spring pads and chests closed for Horo and Kuma
  private glider: Glider | null;
  private springPads: SpringPads | null;
  private ringTrial: RingTrial | null;
  private hurdleTrial: HurdleTrial | null;
  private leader: PetLeader | null; // Inyo as her pets see her
  private yutaVisit: YutaVisit | null; // null when he left the forest on an earlier day
  private wildFireSound: FireSound | null;
  private playerBurn: PlayerBurn | null;
  private animalFires: AnimalFires | null;
  private shrineHall: ShrineHall | null;
  private shrineLoader: ShrineLoader | null; // opaque while it covers the screen, so the world is not drawn under it
  private windTrial: WindTrial | null;
  private mazeTrial: MazeTrial | null;
  private hallIntro: ShrineHallName | null; // hall whose entry banner waits until Inyo has formed inside
  private wasOnPad: boolean;
  private wasAtWall: boolean;
  private readonly blackout: Blackout;
  private readonly deathScreen: DeathScreen;
  private readonly talkBox: TalkBox;
  private readonly hud: Hud;
  private readonly shrinePrompt: ShrinePrompt;
  private readonly ridePrompt: ShrinePrompt;
  private readonly petCall: PetCall;
  private readonly ringCount: TrialCount;
  private readonly hurdleHud: HurdleHud;
  private readonly preloadedHalls: Set<ShrineHallName>;
  private readonly rehearsals: Map<ShrineHallName, ShrineRehearsal>;
  private isOpeningShrine: boolean; // hall assets loading, so a second press waits
  private readonly wolfSeen: THREE.Vector3;
  private readonly maulPoint: THREE.Vector3;
  private readonly maulWay: THREE.Vector3;
  private readonly missingAt: Map<string, number>; // when each notice last showed
  private hallLayout: ShrineHallLayout | null;
  private shrineTravel: ShrineTravel | null;
  private hazardRecovery: HazardRecovery | null;
  private rescue: Rescue | null;
  private wasDowned: boolean; // Inyo was down last frame, so a wake inside a hall restarts its trial
  private hallColor: number; // the open hall's accent, Inyo burns away in it when she falls into its hazard
  private readonly crosshair: Crosshair;
  private scope: Scope | null;
  private readonly scopeView: ScopeView;
  private readonly album: Album;
  private readonly photoMode: PhotoMode;
  private readonly photoView: PhotoView;
  private isShooting: boolean; // a photo is still being saved
  private chests: Chests | null;
  private readonly lessons: Lessons;
  private foodModelsValue: FoodModels | null;
  private readonly lessonTab: LessonTab;
  private readonly notices: Notices;
  private readonly villageTitles: VillageTitles;
  private readonly statusBar: StatusBar;
  private readonly levelBadge: LevelBadge;
  private readonly levelTracker: LevelTracker;
  private readonly levelUp: LevelUp;
  private readonly progressPanel: ProgressPanel;
  private readonly hearts: Hearts;
  private readonly buffBar: BuffBar;
  private readonly objective: Objective;
  private readonly petRest: PetRest;
  private readonly petHealth: PetHealth;
  private readonly staminaWheel: StaminaWheel;
  private readonly petWheel: StaminaWheel;
  private readonly itemTag: ItemTag;
  private readonly quickEat: QuickEat;
  private readonly cooking: Cooking;
  private readonly eating: Eating;
  private readonly weaponSlot: ToolSlot;
  private readonly wheelSlot: ToolSlot;
  private readonly toolWheel: ToolWheel;
  private readonly arrowChip: ArrowChip;
  private readonly controlHints: ControlHints;
  private readonly switcher: Switcher;
  private readonly shrineHud: ShrineHud;
  private readonly menuButton: MenuButton;
  private readonly regionNag: RegionNag;
  private readonly minimap: Minimap;
  private readonly mainMap: MainMap;
  private readonly markers: Markers;
  private readonly trail: Trail;
  private readonly exploration: Exploration;
  private readonly inventory: Inventory;
  private readonly calendarRing: CalendarRing;
  private readonly calendarPopup: CalendarPopup;
  private readonly mixer: Mixer;
  private readonly music: Music;
  private readonly musicDirector: MusicDirector;
  private readonly soundEngine: SoundEngine;
  private readonly ambience: AmbienceMixer;
  private readonly playerSounds: PlayerSounds;
  private readonly horseSounds: MountSounds;
  private readonly bearSounds: MountSounds;
  private readonly petSounds: PetSounds;
  private readonly fightView: FightView;
  private readonly pulledFoe: PulledFoe;
  private readonly animalBreaths: AnimalBreaths;
  private readonly eventSounds: EventSounds;
  private readonly hallSounds: HallSounds;
  private readonly wallSounds: WallSounds;
  private hasPlayBegun: boolean;
  private endingWait: number; // time the hall has been quiet since the last shrine was completed
  private audioTime: number;
  private readonly mapForward: THREE.Vector3;
  private mapRegions: MapRegions | null;
  private minimapMode: MinimapMode;
  private readonly systemMenu: SystemMenu;
  private readonly inventoryMenu: InventoryMenu;
  private objectiveTracker: ObjectiveTracker | null;
  private shrineKeys: ShrineKeys | null;
  private readonly travel: TravelTracker;
  private readonly achievements: Achievements;
  private shrineNearText: string | null; // the outside shrine prompt, shown when no chest is in reach
  private heardCut: number; // the swing that last sounded on a bat or bee
  private isEarlyWolfTipped: boolean; // told about the first wolf met before she has the bow
  private readonly introducedTrials: Set<string>; // outdoor trials whose title was shown since loading
  private isChestLock: boolean; // Game froze Inyo for a chest lid, so Game frees her
  private shownReward: RewardId | null; // the reward on the open item card
  private debug: Debug | null;
  private gpuTimer: GpuTimer | null;
  private gameDestroyed: boolean;
  private sinceSave: number;

  public constructor(canvas: HTMLCanvasElement, analytics: Analytics) {
    this.analytics = analytics;
    this.perfSampler = new PerfSampler(analytics);
    this.time = new Time();
    this.testShrine = HAS_DEBUG && isDebugMode() ? shrineFromUrl() : null;
    this.save = new Save(this.testShrine === null);
    if (HAS_DEBUG && this.testShrine)
      setTestProgress(this.save, this.testShrine);
    this.renderer = new Renderer(canvas);
    this.quality = new Quality(
      this.renderer.context,
      this.save.get('settings'),
    );
    this.viewport = new Viewport(this.resize, this.quality.tierConfig);
    this.input = new Input(KEY_BINDINGS);
    this.pointer = new Pointer(canvas);
    this.pause = new Pause();
    this.mixer = new Mixer(this.save.get('settings').audio);
    this.music = new Music(this.mixer.context, this.mixer.musicInput);
    this.musicDirector = new MusicDirector(this.music);
    this.soundEngine = new SoundEngine(
      this.mixer.context,
      this.mixer.busInputs,
    );
    this.hasPlayBegun = false;
    this.endingWait = 0;
    this.audioTime = -1;
    this.assets = new Assets(this.renderer.instance);
    this.hadSave = this.save.get('player') !== null;
    this.intro = null;
    this.ending = null;
    this.tabTitle = new TabTitle();
    this.hazardSound = new THREE.Vector3();
    this.qualityPicker = null;
    this.loaderFade = null;
    this.mainLoader = new MainLoader(
      this.savedSeason(),
      this.save.get('settings').audio.isMuted,
    );
    this.titleScreen = new TitleScreen();
    this.camera = new Camera(this.pointer, this.save.get('settings').look);
    this.physics = new Physics();
    this.world = new World();
    this.ambience = new AmbienceMixer(this.soundEngine, this.world);
    this.playerSounds = new PlayerSounds({
      sound: this.soundEngine,
      world: this.world,
      physics: this.physics,
      isInHall: () => this.shrineHall !== null,
      hallWaterLevel: () => this.shrineHall?.waterLevel ?? null,
      boatSpeed: () => this.boat?.speed ?? 0,
      isThreatened: () => this.isInyoThreatened(),
    });
    this.horseSounds = this.createMountSounds(HORSE_SOUNDS);
    this.bearSounds = this.createMountSounds(BEAR_SOUNDS);
    this.petSounds = new PetSounds(this.soundEngine);
    this.pulledFoe = new PulledFoe();
    this.fightView = new FightView(this.camera.instance.position);
    this.animalBreaths = new AnimalBreaths(this.soundEngine);
    this.hallSounds = new HallSounds(this.soundEngine);
    this.wallSounds = new WallSounds(this.soundEngine);
    this.eventSounds = new EventSounds(this.soundEngine, () =>
      this.player ? this.player.position : undefined,
    );
    this.postFx = new PostFx(
      this.renderer.instance,
      this.world.scene,
      this.camera.instance,
    );
    this.unseenDraws = new UnseenDraws({
      renderer: this.renderer.instance,
      scene: this.world.scene,
      camera: this.camera.instance,
      target: () => this.postFx.sceneTarget,
    });
    this.emptyFocus = new THREE.Vector3();
    this.steadyFocus = new THREE.Vector3();
    this.player = null;
    this.archery = null;
    this.aimControl = null;
    this.swordControl = this.createSwordControl();
    this.sword = null;
    this.stick = null;
    this.isWeaponWaiting = false;
    this.groundSticks = null;
    this.groundMasks = null;
    this.playerMask = null;
    this.stickAir = null;
    this.stickGuide = null;
    this.swordSlash = null;
    this.firstGroups = this.findFirstGroups();
    this.lateTimer = 0;
    this.bees = null;
    this.koi = null;
    this.herons = null;
    this.ducks = null;
    this.forage = null;
    this.rabbits = null;
    this.deer = null;
    this.wolves = null;
    this.bonkies = null;
    this.bone = null;
    this.kiro = null;
    this.bats = null;
    this.mavi = null;
    this.eagles = null;
    this.shio = null;
    this.reva = null;
    this.torchSwitch = new TorchSwitch(
      this.save.get('pets').isTorchOn,
      (isTorchOn) => {
        this.save.set('pets', { isTorchOn });
      },
    );
    this.handTorch = null;
    this.loadout = null;
    this.wornAsset = null;
    this.regionUnlock = null;
    this.beachCritters = null;
    this.glints = null;
    this.lastRustle = new THREE.Vector3();
    this.lastRustleTime = -Infinity;
    this.blood = null;
    this.landingDust = null;
    this.playerSplashes = null;
    this.poolSplashes = null;
    this.isWarming = false;
    this.boat = null;
    this.arrival = null;
    this.horse = null;
    this.bear = null;
    this.bearEyes = new BearEyes();
    this.mountTracks = [];
    this.swimGrid = null;
    this.kiroGrid = null;
    this.mountGrid = null;
    this.glider = null;
    this.springPads = null;
    this.wasOnPad = false;
    this.wasAtWall = false;
    this.ringTrial = null;
    this.hurdleTrial = null;
    this.yutaVisit = null;
    this.leader = null;
    this.wildFireSound = null;
    this.playerBurn = null;
    this.animalFires = null;
    this.shrineHall = null;
    this.shrineLoader = null;
    this.wasDowned = false;
    this.windTrial = null;
    this.mazeTrial = null;
    this.hallIntro = null;
    this.blackout = new Blackout();
    this.deathScreen = new DeathScreen();
    this.talkBox = new TalkBox();
    this.hud = new Hud();
    this.hud.hidden = true;
    this.shrinePrompt = new ShrinePrompt(this.hud.stack('actions'));
    this.ridePrompt = new ShrinePrompt(this.hud.stack('actions'));
    this.petCall = new PetCall(this.hud.stack('actions'));
    this.ringCount = new TrialCount(this.hud.stack('map'), 'trial-ring');
    this.hurdleHud = new HurdleHud(this.hud.stack('race'));
    this.preloadedHalls = new Set();
    this.rehearsals = new Map();
    this.isOpeningShrine = false;
    this.missingAt = new Map();
    this.wolfSeen = new THREE.Vector3();
    this.maulPoint = new THREE.Vector3();
    this.maulWay = new THREE.Vector3();
    this.hallLayout = null;
    this.shrineTravel = null;
    this.hazardRecovery = null;
    this.rescue = null;
    this.hallColor = 0;
    this.crosshair = new Crosshair();
    this.scope = null;
    this.scopeView = new ScopeView();
    this.album = new Album();
    this.photoMode = this.createPhotoMode(canvas);
    this.photoView = new PhotoView();
    this.isShooting = false;
    this.chests = null;
    this.lessons = new Lessons(
      this.save.get('lessons'),
      this.save.get('settings').lessons,
    );
    this.lessonTab = new LessonTab(this.hud.stack('actions'));
    this.statusBar = new StatusBar(this.hud.stack('status'));
    this.levelBadge = new LevelBadge(this.statusBar.element, () => {
      this.toggleProgress();
    });
    this.levelTracker = new LevelTracker(() => this.completion);
    this.levelUp = new LevelUp((element) => {
      this.hud.attach(element);
    });
    this.progressPanel = new ProgressPanel((element) => {
      this.hud.attach(element);
    });
    this.hearts = new Hearts(this.statusBar.element);
    this.buffBar = new BuffBar(this.hud.stack('status'));
    this.objective = new Objective(this.hud.stack('status'));
    this.petRest = new PetRest(this.hud.stack('status'));
    this.cooking = new Cooking();
    this.heardCut = 0;
    this.weaponSlot = new ToolSlot(
      this.hud.stack('belt'),
      'switchWeapon',
      'Switch weapon',
      () => {
        this.switcher.next('weapons');
      },
    );
    this.quickEat = new QuickEat(this.hud.stack('belt'), (food) =>
      this.lookOf(food),
    );
    this.wheelSlot = new ToolSlot(
      this.hud.stack('belt'),
      'toolWheel',
      'Tool wheel',
      () => {
        this.openWheel();
      },
    );
    this.toolWheel = new ToolWheel();
    this.petHealth = new PetHealth(this.hud.stack('gear'));
    this.arrowChip = new ArrowChip(this.hud.stack('gear'));
    this.controlHints = new ControlHints(
      this.hud.stack('gear'),
      this.save.get('settings').hints,
    );
    this.switcher = new Switcher(this.switcherList);
    this.staminaWheel = new StaminaWheel((element) => {
      this.hud.attach(element);
    }, true);
    this.petWheel = new StaminaWheel((element) => {
      this.hud.attach(element);
    }, false);
    this.itemTag = new ItemTag(this.world.scene);
    this.minimap = new Minimap((element) => {
      this.hud.attach(element);
    }, this.assets);
    this.mapForward = new THREE.Vector3();
    this.markers = new Markers(this.save.get('markers'));
    this.mapRegions = null;
    this.trail = new Trail(this.save.get('trail'));
    this.exploration = new Exploration(
      this.save.get('exploration'),
      this.trail,
    );
    this.inventory = new Inventory(this.save.get('inventory'));
    this.foodModelsValue = null;
    this.inventoryMenu = new InventoryMenu(
      this.inventory,
      this.cooking,
      this.album,
      {
        canEat: (food) => this.player?.canEat(food) ?? false,
        fitBuffs: (times) =>
          this.player?.buffs.fit(times) ?? { kept: [], dropped: [] },
        eat: (food) => {
          this.eating.eat(food);
        },
      },
      () => this.inventoryWorld(),
    );
    this.mainMap = new MainMap(this.markers, this.trail, this.exploration);
    this.minimapMode = this.save.get('settings').minimap;
    this.shrineHud = new ShrineHud(this.hud);
    this.menuButton = new MenuButton(this.hud.stack('gear'), () => {
      this.openSystemMenu();
    });
    this.regionNag = new RegionNag(this.hud.stack('map'));
    this.systemMenu = new SystemMenu({
      quality: this.quality,
      time: this.time,
      viewport: this.viewport,
      audio: this.save.get('settings').audio,
      look: this.save.get('settings').look,
      minimap: this.save.get('settings').minimap,
      hints: this.save.get('settings').hints,
    });
    this.objectiveTracker = null;
    this.shrineKeys = null;
    this.villageTitles = new VillageTitles(this.save.get('villages'));
    this.notices = new Notices(
      this.hud.stack('notice'),
      this.save.get('regionCards').seen,
    );
    this.eating = new Eating({
      player: () => this.player,
      inventory: this.inventory,
      cooking: this.cooking,
      quickEat: this.quickEat,
      notices: this.notices,
      sound: this.soundEngine,
    });
    this.travel = new TravelTracker(this.save.get('travel'));
    this.shrineNearText = null;
    this.isEarlyWolfTipped = false;
    this.introducedTrials = new Set();
    this.isChestLock = false;
    this.shownReward = null;
    this.debug = null;
    this.gpuTimer = null;
    this.gameDestroyed = false;
    this.sinceSave = 0;
    this.setTime();
    this.calendarRing = new CalendarRing(
      this.minimap.root,
      this.world.calendar,
    );
    this.calendarPopup = new CalendarPopup(
      this.minimap.root,
      this.world.calendar,
    );
    this.achievements = new Achievements(
      this.world.calendar,
      { bloodMoon: this.world.bloodMoon, aurora: this.world.aurora },
      this.save.get('achievements'),
    );
    this.setEvents();
    this.resize();
    this.setPause();
    this.setQuality();
    this.setTitle();
    this.setMenus();
    this.setPhoto();
    this.setLoop();
    this.setAssets();
    this.setDebug();
  }

  public destroy(): void {
    this.gameDestroyed = true;
    this.debug?.destroy();
    this.handToSave();
    this.save.destroy();
    this.viewport.destroy();
    this.input.destroy();
    this.pointer.destroy();
    this.pause.destroy();
    window.clearTimeout(this.lateTimer);
    this.aimControl?.destroy();
    this.swordControl.destroy();
    this.sword?.destroy();
    this.groundSticks?.destroy();
    this.groundMasks?.destroy();
    this.playerMask?.destroy();
    this.stickAir?.destroy();
    this.stickGuide?.destroy();
    this.swordSlash?.destroy();
    this.stick?.destroy();
    this.controlHints.destroy();
    this.archery?.destroy();
    this.bees?.destroy();
    this.koi?.destroy();
    this.herons?.destroy();
    this.ducks?.destroy();
    this.forage?.destroy();
    this.rabbits?.destroy();
    this.deer?.destroy();
    this.kiro?.destroy();
    this.loadout?.destroy();
    this.wolves?.destroy();
    this.bonkies?.destroy();
    this.bone?.destroy();
    this.bats?.destroy();
    this.mavi?.destroy();
    this.eagles?.destroy();
    this.shio?.destroy();
    this.reva?.destroy();
    this.beachCritters?.destroy();
    this.blood?.destroy();
    this.landingDust?.destroy();
    this.playerSplashes?.destroy();
    this.poolSplashes?.destroy();
    this.glider?.destroy();
    this.springPads?.destroy();
    this.ringTrial?.destroy();
    this.hurdleTrial?.destroy();
    this.shrineHall?.destroy();
    this.endRehearsals();
    this.arrival?.destroy();
    this.boat?.destroy();
    for (const tracks of this.mountTracks) tracks.destroy();
    this.horse?.destroy();
    this.bear?.destroy();
    this.player?.destroy();
    this.world.destroy();
    this.postFx.destroy();
    this.blackout.destroy();
    this.deathScreen.destroy();
    this.yutaVisit?.destroy();
    this.talkBox.destroy();
    this.wildFireSound?.destroy();
    this.mainLoader?.destroy();
    this.qualityPicker?.destroy();
    this.titleScreen.destroy();
    this.achievements.destroy();
    this.menuButton.destroy();
    this.regionNag.destroy();
    this.calendarRing.destroy();
    this.calendarPopup.destroy();
    this.minimap.destroy();
    this.mainMap.destroy();
    this.markers.destroy();
    this.systemMenu.destroy();
    this.inventoryMenu.destroy();
    this.music.destroy();
    this.ambience.destroy();
    this.playerSounds.destroy();
    this.horseSounds.destroy();
    this.bearSounds.destroy();
    this.hallSounds.destroy();
    this.wallSounds.destroy();
    this.soundEngine.destroy();
    this.mixer.destroy();
    this.foodModelsValue?.destroy();
    this.shrinePrompt.destroy();
    this.ridePrompt.destroy();
    this.petCall.destroy();
    this.ringCount.destroy();
    this.hurdleHud.destroy();
    this.chests?.destroy();
    this.lessons.destroy();
    this.lessonTab.destroy();
    this.notices.destroy();
    this.villageTitles.destroy();
    this.shrineKeys?.destroy();
    this.progressPanel.destroy();
    this.levelUp.destroy();
    this.levelTracker.destroy();
    this.levelBadge.destroy();
    this.hearts.destroy();
    this.statusBar.destroy();
    this.buffBar.destroy();
    this.objective.destroy();
    this.petRest.destroy();
    this.petHealth.destroy();
    this.staminaWheel.destroy();
    this.itemTag.destroy();
    this.petWheel.destroy();
    this.quickEat.destroy();
    this.weaponSlot.destroy();
    this.wheelSlot.destroy();
    this.toolWheel.destroy();
    this.handTorch?.destroy();
    this.switcher.destroy();
    this.tabTitle.destroy();
    this.shrineHud.destroy();
    this.hud.destroy();
    this.travel.destroy();
    this.shrineTravel?.destroy();
    this.hazardRecovery?.destroy();
    this.rescue?.destroy();
    this.crosshair.destroy();
    this.scope?.destroy();
    this.scopeView.destroy();
    this.photoMode.destroy();
    this.photoView.destroy();
    this.album.destroy();
    this.gpuTimer?.destroy();
    this.physics.destroy();
    this.assets.destroy();
    this.renderer.destroy();
  }

  private readonly snowLift = (x: number, z: number): number =>
    this.world.snowCover?.liftAt(x, z) ?? 0;

  private readonly rustleTree = (point: THREE.Vector3): void => {
    const now = performance.now() / 1000;
    const { repeatGap, repeatReach } = TREE_CROWNS.shake;
    if (
      now - this.lastRustleTime < repeatGap &&
      point.distanceToSquared(this.lastRustle) < repeatReach * repeatReach
    )
      return;
    this.lastRustle.copy(point);
    this.lastRustleTime = now;
    this.world.trees?.shakeCrown(point.x, point.z);
    this.world.weather?.leaves.burst.spawn(point);
  };

  private readonly resize = (): void => {
    if (this.mainMap.isOpen) {
      this.mainMap.resize();
      return;
    }
    this.camera.resize(this.viewport.width, this.viewport.height);
    this.resizeDrawing(this.viewport.dpr);
    if (this.photoMode.isOpen) this.photoMode.redraw();
    if (this.pause.isPaused) this.render();
  };

  private readonly applyQuality = (): void => {
    this.viewport.setDprLimit(this.quality.tierConfig);
    this.world.setFoliage(this.quality.foliage);
    this.save.set('settings', this.quality.snapshot);
  };

  private readonly update = (timestamp: number): void => {
    this.updateAudio(timestamp);
    this.tabTitle.update(timestamp, this.tabState);
    this.quality.update(
      timestamp,
      this.player !== null &&
        !this.mainLoader &&
        !this.pause.isPaused &&
        !document.hidden,
    );
    if (this.mainLoader) return;
    this.swordControl.update();
    if (this.mainMap.isOpen) {
      this.updateMainMap(timestamp);
      return;
    }
    if (this.photoMode.isOpen) {
      if (!this.photoMode.update(timestamp)) return;
      this.input.clear();
      this.pointer.clear();
      return;
    }
    if (this.pause.has('intro')) this.unseenDraws.drawNext();
    if (!this.time.update(timestamp) || this.isWarming) return;
    this.perfSampler.update(
      timestamp,
      this.musicStage() === 'play' && !this.pause.isPaused && !document.hidden,
      this.perfDetails,
    );
    const delta = this.time.delta;
    if (!this.shrineTravel?.isBusy) this.handleActions();
    this.handWeapon?.update(delta);
    if (this.archery?.isActive && this.player?.isSwimming) this.pauseWeapon();
    this.returnWeapon();
    this.updateDiscovery(delta);
    this.achievements.update(delta, this.shrineHall === null);
    for (let i = 0; i < this.time.fixedSteps; i++) {
      this.player?.fixedUpdate(this.camera.yaw, this.time.fixedDelta);
      this.physics.step(this.time.fixedDelta);
      this.player?.afterPhysicsStep(this.time.fixedDelta);
    }
    for (const mount of [this.horse, this.bear]) {
      if (this.shrineHall) mount?.suspend();
      else mount?.update(delta, this.camera.yaw);
    }
    if (!this.shrineHall)
      for (const tracks of this.mountTracks) tracks.update(delta);
    this.player?.update(this.time.alpha, delta);
    this.leader?.update();
    this.arrival?.update(delta, this.intro?.arrivalTime ?? 0);
    this.boat?.update(delta);
    this.springPads?.update(delta);
    this.glider?.update(
      delta,
      this.world.dayNight.current,
      this.world.windLines?.wetness ?? 0,
    );
    this.updateStickAir(delta);
    this.updateSwordSlash(delta);
    this.updateArchery(delta);
    this.scope?.update(delta);
    this.hideMount();
    this.camera.setScoped(
      this.scope?.isViewing ?? false,
      this.scope?.zoom ?? SCOPE.zoom.start,
    );
    if (!this.shrineHall) this.updateOutside(delta);
    if (this.player) this.glints?.update(delta, this.player.position);
    this.blood?.update(delta);
    this.landingDust?.update(delta);
    if (!this.shrineHall) this.playerSplashes?.update(delta);
    this.updatePool(delta);
    const focus = this.cameraFocus();
    this.camera.update(delta, focus, this.world.heightField, this.physics);
    this.player?.viewFrom(
      this.camera.instance.position,
      delta,
      this.shrineHall ? null : this.world.wind,
    );
    this.updateSound(delta);
    this.aim();
    this.viewWater(delta);
    if (this.shrineHall) {
      this.world.fog.followCamera(this.camera.instance);
      this.shrineHall.update(delta, this.player?.position ?? null);
      if (this.player)
        this.player.isHeldStill = this.mazeTrial?.isLooking ?? false;
      this.shrineHall.viewFrom(this.camera.instance.position, delta);
      this.updateHazard(this.shrineHall, delta);
      this.restartOnWake(this.shrineHall);
      this.updateWindTrial();
      if (
        this.player &&
        this.shrineTravel?.state === 'inside' &&
        (this.shrineHall.isAtExit(this.player.position) ||
          this.isReadyToEnd(this.player, delta))
      )
        this.leaveShrine();
      this.shrinePrompt.show(this.trialPrompt() ?? this.hallPrompt());
    } else this.updateOutsideAfterCamera(focus, delta);
    this.updateFire(delta);
    this.updateTorch(delta);
    this.updatePostFx(delta);
    this.saveWorld(delta);
    this.save.update(delta);
    this.shrineTravel?.update(delta);
    this.blackout.update(
      Math.max(
        this.player?.darkness ?? 0,
        this.shrineTravel?.cover ?? 0,
        this.hurdleTrial?.cover ?? 0,
        this.scope?.cover ?? 0,
        this.yutaVisit?.cover ?? 0,
        this.arrival?.cover ?? 0,
      ),
    );
    this.deathScreen.update(this.player?.downTime ?? null);
    this.crosshair.update(this.archery?.wantsAimCamera ?? false);
    if (this.scope) {
      this.scope.readRange(this.camera.instance, delta);
      this.scopeView.update(
        this.scope,
        this.markers.pins,
        this.camera.instance,
        delta,
      );
    }
    this.updateHud(delta);
    if (!this.shrineLoader?.isCovering) this.render();
    this.updateMinimap(delta);
    this.updateTrail(delta);
    this.input.clear();
    this.pointer.clear();
  };

  private resizeDrawing(dpr: number): void {
    const { width, height } = this.viewport;
    this.renderer.resize(width, height, dpr);
    this.postFx.resize(width, height);
    this.world.resize(height, dpr);
    this.player?.dissolve.resize(height, dpr);
  }

  private setEvents(): void {
    this.quickEat.events.on('eat', (key) => {
      this.eating.startBite(key);
    });
    this.quickEat.events.on('empty', this.warnNoFood);
    this.quickEat.events.on('switched', () => {
      this.switcher.next('food');
    });
    this.switcher.events.on('empty', (id) => {
      if (id === 'food') this.warnNoFood();
    });
    this.switcher.events.on('opened', () => {
      this.pause.add('switcher');
    });
    this.switcher.events.on('closed', () => {
      this.pause.remove('switcher');
    });
    this.switcher.events.on('picked', this.onSwitched);
    this.inventory.events.on('change', () => {
      this.save.set('inventory', this.inventory.saveState);
    });
    this.shrineHud.chipEvents.on('pressed', this.toggleMazeMap);
    this.regionNag.events.on('pressed', () => {
      this.remindClaim();
    });
    this.villageTitles.events.on('arrived', ({ village, isFirst }) => {
      this.notices.showTitle({
        title: village.name,
        sub: village.kind,
        hold: isFirst ? REGION_CARD.firstHold : REGION_CARD.revisitHold,
      });
      this.save.set('villages', this.villageTitles.saveState);
    });
    this.notices.events.on('regionSeen', (seen) => {
      this.save.set('regionCards', { seen });
    });
    this.levelTracker.events.on('set', (level) => {
      this.levelBadge.show(level);
    });
    this.levelTracker.events.on('changed', (counts) => {
      this.progressPanel.refresh(counts);
    });
    this.levelTracker.events.on('gained', (gain) => {
      this.levelUp.add(gain);
    });
    this.levelUp.events.on('landed', (level) => {
      this.levelBadge.show(level);
      this.levelBadge.bump();
    });
    this.travel.events.on('reached', this.onMilestone);
    this.lessons.events.on('changed', (view) => {
      this.lessonTab.show(view);
    });
    this.notices.itemGet.events.on('closed', this.onCardClosed);
    this.achievements.events.on('earned', this.onOutfitEarned);
  }

  private setTime(): void {
    this.world.restoreTime(this.save.get('time'));
    this.world.restoreBurnt(this.save.get('villages').burnt);
  }

  private setLoop(): void {
    this.soundEngine
      .preload('core', true)
      .then(() => this.soundEngine.preload('wolves', true))
      .catch(console.error);
    this.renderer.setAnimationLoop(this.update);
  }

  private handleActions(): void {
    if (this.arrival) return;
    if (this.yutaVisit?.isTalking) {
      this.yutaVisit.handleInput(this.input);
      return;
    }
    if (this.hurdleTrial?.isOver) {
      this.hurdleHud.answer(this.hurdleTrial, this.input);
      return;
    }
    if (this.scope?.isActive) {
      this.scope.handleInput(this.camera.instance);
      return;
    }
    this.handleWeaponInput();
    if (
      this.input.wasPressed('menu') &&
      !this.aimControl?.tookEscape &&
      !this.swordControl.tookEscape &&
      !this.calendarPopup.close() &&
      !this.progressPanel.close() &&
      !(this.lessons.isTeachingPutAway && this.putWeaponAway()) &&
      !this.lessons.skip() &&
      !this.putWeaponAway()
    )
      this.openSystemMenu();
    if (this.input.wasPressed('mazeMap')) this.toggleMazeMap();
    if (this.input.wasPressed('map')) this.openMap();
    if (this.input.wasPressed('inventory')) this.openInventory();
    if (this.input.wasPressed('progress')) this.toggleProgress();
    if (this.input.wasPressed('photo')) this.openPhotoMode();
    if (this.input.wasPressed('toolWheel')) {
      this.openWheel();
      return;
    }
    if (this.input.wasPressed('interact') && this.notices.itemGet.tryClose())
      return;
    if (this.input.wasPressed('interact') && this.hurdleTrial?.canRestart) {
      this.hurdleTrial.retry();
      return;
    }
    if (this.input.wasPressed('interact') && this.hurdleTrial?.tryStart())
      return;
    if (
      this.input.wasPressed('interact') &&
      this.mount?.isRiding &&
      this.tryTalkToYuta()
    )
      return;
    if (
      this.input.wasPressed('interact') &&
      !this.glider?.isGliding &&
      !this.mount?.isRiding &&
      !this.tryTrial() &&
      !this.tryClaim() &&
      !(!this.shrineHall && this.world.shrines?.tryEnter()) &&
      !this.tryOpenChest() &&
      !this.tryTalkToYuta() &&
      !this.tryPickUpStick() &&
      !this.tryPickUpBone() &&
      !this.tryPickUpMask() &&
      !this.bees?.tryPickUp() &&
      !(this.player && this.kiro?.tryInteract(this.player.position)) &&
      !(this.player && this.koi?.tryCollect(this.player.position)) &&
      !(this.player && this.herons?.tryCollect(this.player.position)) &&
      !(this.player && this.ducks?.tryCollect(this.player.position)) &&
      !(this.player && this.forage?.tryCollect(this.player.position)) &&
      !(this.player && this.rabbits?.tryCollect(this.player.position)) &&
      !(this.player && this.deer?.tryCollect(this.player.position)) &&
      !(this.player && this.wolves?.tryCollect(this.player.position)) &&
      !(this.player && this.beachCritters?.tryCollect(this.player.position)) &&
      !(this.player && this.bats?.tryCollect(this.player.position))
    )
      this.springPads?.tryLaunch();
    if (this.input.wasPressed('ride') && !this.glider?.isGliding)
      this.toggleRide();
    if (this.input.wasPressed('whistle')) this.callMount();
    if (this.input.wasPressed('glide')) this.toggleGlide();
    if (this.input.wasPressed('torch')) this.toggleTorch();
    if (this.input.wasPressed('scope')) this.toggleScope();
    if (this.input.wasPressed('hunt')) {
      if (this.kiro?.canHunt) this.lessons.signal('kiroSent');
      this.kiro?.sendHunt();
      if (this.shio?.canHunt) this.lessons.signal('shioSent');
      if (this.shio?.tryHunt()) {
        this.soundEngine.play('otter_chirp', {
          position: this.player?.position,
        });
      }
    }
  }

  private readonly openHall = (): ShrineHall | null => this.shrineHall;

  private trialPrompt(): string | null {
    const { shrineHall, player } = this;
    if (!shrineHall?.trial || !player || this.shrineTravel?.isBusy) return null;
    return shrineHall.trial.prompt(shrineHall.toLocal(player.position));
  }

  private linkTrial(name: ShrineHallName): void {
    const trial = this.shrineHall?.trial;
    if (!trial) return;
    this.hallIntro = name;
    this.eventSounds.trial(trial.events);
    if (trial instanceof PathTrial)
      this.eventSounds.tiles(trial.tileEvents, trial.pathEvents);
    trial.events.on('toast', (toast) => {
      this.notices.showToast(toast);
    });
    trial.events.on('failed', () => {
      this.shrineHud.flash();
    });
    trial.events.on('hit', (hit) => {
      this.shrineHud.pop(hit, this.camera.instance);
    });
    trial.events.on('solved', () => {
      this.notices.showTitle({
        title: SHRINE_COACH.complete,
        sub: trial.title,
        isMessage: true,
        hold: 4.2,
      });
      this.notices.showToast({
        text: SHRINE_COACH.claimToast,
        kind: 'good',
        icon: 'check',
        hold: 6.2,
      });
    });
  }

  private introduceHall(): void {
    const name = this.hallIntro;
    const trial = this.shrineHall?.trial;
    if (!name || !trial) return;
    this.hallIntro = null;
    const { region } = SHRINE_HALLS[name];
    this.notices.showTitle({
      title: trial.title,
      sub: shrineName(region),
    });
    if (trial.progress >= 1) return;
    const intro = TRIAL_COACH[name].intro.replace(
      '{pass}',
      String(WIND_TRIAL.passScore),
    );
    this.notices.showToast({
      text: intro,
      icon: name === 'blue' ? 'steps' : 'eye',
      hold: 5.2,
    });
  }

  private hallObjective(hall: ShrineHall): ObjectiveView | null {
    const trial = hall.trial;
    if (!trial) return null;
    const reason =
      trial.objective ??
      (hall.reward.state === 'active' ? SHRINE_COACH.claim : null);
    if (!reason) return null;
    return {
      title: trial.title,
      count: null,
      route: null,
      reason,
      angle: null,
      progress: trial.progress,
      tint:
        (this.hallLayout && SHRINES.sites[this.hallLayout.region]?.color) ??
        OBJECTIVE.tint,
    };
  }

  private readonly toggleMazeMap = (): void => {
    this.mazeTrial?.toggleMap();
  };

  private tryTrial(): boolean {
    if (this.trialPrompt() === null) return false;
    this.shrineHall?.trial?.interact();
    return true;
  }

  private canClaim(): boolean {
    const { shrineHall, player } = this;
    const unlock = this.regionUnlock;
    const region = this.hallLayout?.region ?? null;
    if (
      !shrineHall ||
      !player ||
      !unlock ||
      region === null ||
      this.shrineTravel?.isBusy
    )
      return false;
    if (!unlock.isUnlocked(region) || unlock.isWoken(region)) return false;
    return shrineHall.reward.canClaim(shrineHall.toLocal(player.position));
  }

  private tryClaim(): boolean {
    const unlock = this.regionUnlock;
    if (!this.canClaim() || !unlock) return false;
    const isLast = unlock.allUnlocked;
    const region = this.hallLayout?.region ?? -1;
    const woken = REGIONS.names[region] ?? '';
    if (isLast) unlock.finish();
    else unlock.unlockNext();
    this.notices.showTitle({
      title: isLast
        ? FIELD_NOTICES.finishTitle
        : FIELD_NOTICES.revealedTitle.replace('{region}', woken),
      sub: isLast
        ? REGIONS.titles.join(', ')
        : FIELD_NOTICES.revealedSub.replace(
            '{region}',
            REGIONS.titles[unlock.frontier] ?? '',
          ),
      isMessage: true,
      hold: 4.2,
    });
    this.giveShrineReward();
    if (isLast) this.earnFinaleOutfit();
    this.shrineHall?.reward.setState(isLast ? 'complete' : 'done');
    this.save.set('regions', unlock.saveState);
    return true;
  }

  private giveShrineReward(): void {
    const reward = this.hallLayout?.reward;
    if (!reward || !this.loadout) return;
    giveReward(this.loadout, CHESTS.rewards[reward]);
    this.save.set('loadout', this.loadout.saveState);
    this.showRewardCard(reward);
  }

  private updateOutside(delta: number): void {
    for (const bars of [this.bees?.bars, this.bats?.bars]) {
      if (!bars) continue;
      bars.locked = this.handWeapon?.target ?? null;
      bars.sight = this.archery?.sight ?? null;
    }
    this.updateRingTrial(delta);
    this.updateHurdleTrial(delta);
    if (this.player) this.shrineKeys?.update(delta, this.player.position);
    this.bees?.update(
      delta,
      this.world.dayNight.hour,
      this.world.calendar.season,
    );
    if (this.player) {
      this.koi?.update(delta, this.player.position);
      this.herons?.update(delta, this.player.position);
      this.ducks?.update(delta, this.player.position);
      this.forage?.update(delta, this.player.position);
      this.rabbits?.update(delta, this.player.position);
      this.deer?.update(delta, this.player.position);
      this.beachCritters?.update(delta, this.player.position);
      this.bats?.update(delta, this.player.position);
    }
    if (this.player) this.chests?.update(delta, this.player.position);
    this.groundSticks?.update();
    this.groundMasks?.update();
  }

  private callMount(): void {
    const { mount, player } = this;
    if (!player) return;
    if (!mount) {
      this.warnMissing(
        this.loadout?.hasCompanion('horo')
          ? FIELD_NOTICES.horseAway
          : FIELD_NOTICES.horseMissing,
      );
      return;
    }
    const reason = callBlock({
      isInBoat: player.isInBoat,
      isGliding: player.isGliding,
      isInShrine: this.shrineHall !== null,
      isDowned: mount.isDowned,
    });
    if (reason) {
      this.warnMissing(callBlockText(reason, mount.name));
      return;
    }
    if (this.horse?.canCall) this.lessons.signal('horseCalled');
    mount.whistle();
  }

  private toggleRide(): void {
    if (this.shrineHall) return;
    const { boat, mount } = this;
    if (mount?.isRiding && mount.isDowned) {
      mount.release();
      return;
    }
    if (mount?.isDowned && !boat?.isRiding && !boat?.isPlayerNear) {
      this.warnMissing(callBlockText('recovering', mount.name));
      return;
    }
    const isBeside = mount?.isFollower && !mount.isRiding;
    const isBoatFirst = boat?.isRiding === true;
    const isBoatNearer = isBeside && boat?.isPlayerNear;
    if (isBoatFirst || isBoatNearer || !mount?.interact()) boat?.interact();
  }

  private tryOpenChest(): boolean {
    const { player, chests } = this;
    if (!player || !chests || this.shrineHall) return false;
    return chests.tryOpen(player.position);
  }

  private get ridingChestText(): string | null {
    const { player, chests, mount } = this;
    if (!player || !mount?.isRiding || this.hurdleTrial?.isActive) return null;
    return chests?.canOpen(player.position)
      ? FIELD_NOTICES.chestRiding.replace('{pet}', mount.name)
      : null;
  }

  private lockedChestText(): string | null {
    const { player, chests, ringTrial } = this;
    if (
      !player ||
      this.shrineHall ||
      (ringTrial?.isRunning && !ringTrial.isDone) ||
      this.hurdleTrial?.isActive ||
      !(player.isGrounded || player.isRiding)
    )
      return null;
    const spot = chests?.sealedNear(player.position);
    if (!spot) return null;
    const { loadout } = this;
    const {
      wolf,
      wolfNoStick,
      bonkies,
      bonkiesNoWeapon,
      bonkiesRiding,
      rings,
      hurdles,
      hurdlesNoHorse,
    } = FIELD_NOTICES.chestLocked;
    if (spot.id === WOLVES.wild.sentry.chest)
      return loadout?.weapon ? wolf : wolfNoStick;
    if (BONKIES.nests.some(({ chest }) => chest === spot.id)) {
      if (!loadout?.weapon) return bonkiesNoWeapon;
      return this.isOnHoro
        ? bonkiesRiding.replace('{pet}', this.mount?.name ?? '')
        : bonkies;
    }
    if (spot.id !== HURDLE_TRIAL.chest) return rings;
    return loadout?.hasCompanion('horo') ? hurdles : hurdlesNoHorse;
  }

  private outsidePrompt(): string | null {
    const { player, chests } = this;
    if (this.hurdleTrial?.isOver) return null;
    if (this.hurdleTrial?.canRestart) return FIELD_NOTICES.hurdlesRestart;
    if (this.hurdleTrial?.canStart) return FIELD_NOTICES.hurdlesStart;
    if (this.mount?.isRiding) return this.canTalkToYuta ? 'Talk to Yuta' : null;
    if (player && chests?.canOpen(player.position)) return 'Open chest';
    if (this.canTalkToYuta) return 'Talk to Yuta';
    if (player && this.kiro?.canFeed(player.position)) return 'Heal Kiro';
    if (this.stickInReach)
      return this.loadout?.sticks.size ? 'Pick up the stick' : 'Pick up';
    if (this.boneInReach) return 'Pick up';
    if (this.maskInReach) return 'Pick up the mask';
    if (this.bees?.canPickUp) return 'Pick up';
    if (player && this.forage?.canCollect(player.position)) return 'Pick up';
    if (player && this.canCollectCatch(player.position)) return 'Pick up';
    if (this.shrineNearText) return this.shrineNearText;
    return this.springPads?.canUse ? 'Use the spring pad' : null;
  }

  private ridePromptText(): string | null {
    const { boat, mount } = this;
    if (this.hurdleTrial?.isOver) return null;
    if (mount?.isRiding)
      return mount.isPromptDue && !this.controlHints.isEnabled
        ? 'Get off'
        : null;
    if (boat?.isRiding) return 'Get out';
    const isBoatFirst = mount?.isFollower && boat?.isPlayerNear;
    if (mount?.isRidePromptDue && !isBoatFirst) return `Ride ${mount.name}`;
    return boat?.isPlayerNear ? 'Get in the boat' : null;
  }

  private canCollectCatch(feet: THREE.Vector3): boolean {
    return (
      (this.koi?.canCollect(feet) ?? false) ||
      (this.herons?.canCollect(feet) ?? false) ||
      (this.ducks?.canCollect(feet) ?? false) ||
      (this.rabbits?.canCollect(feet) ?? false) ||
      (this.deer?.canCollect(feet) ?? false) ||
      (this.wolves?.canCollect(feet) ?? false) ||
      (this.beachCritters?.canCollect(feet) ?? false) ||
      (this.bats?.canCollect(feet) ?? false)
    );
  }

  private get airPreset(): DayPreset | null {
    return this.hallLayout ? null : this.world.dayNight.current;
  }

  private get canRescue(): boolean {
    const player = this.player;
    return (
      !!this.rescue &&
      !!player &&
      !this.rescue.isBusy &&
      !this.shrineHall &&
      !this.shrineTravel?.isBusy &&
      !player.isCarried &&
      (this.wolves?.huntingWolves ?? 0) === 0 &&
      !this.bonkies?.isFighting &&
      !this.bats?.isAttacking &&
      !player.isDowned
    );
  }

  private get blockState(): BlockState {
    const { mount, player } = this;
    const isRiding = mount?.isRiding ?? false;
    return {
      ridden: isRiding ? (mount?.name ?? null) : null,
      isOnKuma: isRiding && mount === this.bear,
      isInBoat: player?.isInBoat ?? false,
      isGliding: player?.isGliding ?? false,
      isSwimming: player?.isSwimming ?? false,
      isBow: this.loadout?.weapon === 'bow',
      isAiming: this.archery?.isAiming ?? false,
      isInHurdles: this.hurdleTrial?.isActive ?? false,
      isInShrine: this.shrineHall !== null,
      gliderWait: this.glider?.cooldownLeft ?? 0,
    };
  }

  private blockedText(item: BlockableItem): string | null {
    const state = this.blockState;
    const reason = itemBlock(item, state);
    return (
      reason && itemBlockText(item, this.loadout?.weapon ?? null, reason, state)
    );
  }

  private warnBlocked(item: BlockableItem): boolean {
    const reason = itemBlock(item, this.blockState);
    const text = this.blockedText(item);
    if (!reason || !text) return false;
    this.warnMissing(text, `${item} ${reason}`);
    return true;
  }

  private get hasGlider(): boolean {
    return !this.shrineHall && (this.loadout?.gear.has('glider') ?? false);
  }

  private get hasBow(): boolean {
    return this.loadout?.gear.has('bow') ?? false;
  }

  private get handWeapon(): Sword | null {
    const weapon = this.loadout?.weapon ?? null;
    if (!weapon || weapon === 'bow') return null;
    return this[weapon];
  }

  private get isOnHoro(): boolean {
    const { horse, mount } = this;
    return horse !== null && mount === horse && horse.isRiding;
  }

  private toggleGlide(): void {
    const glider = this.glider;
    if (!this.loadout?.gear.has('glider')) {
      this.warnMissing(FIELD_NOTICES.noGlider);
      return;
    }
    if (!glider || this.warnBlocked('glider')) return;
    if (glider.canDeploy) this.pauseWeapon();
    glider.toggle();
  }

  private get canToggleBow(): boolean {
    const archery = this.archery;
    if (!archery || this.player?.isRiding || this.glider?.isGliding)
      return false;
    return archery.isActive || (this.hasBow && !this.player?.isSwimming);
  }

  private get isWeaponOut(): boolean {
    return (this.handWeapon?.isOut ?? false) || !!this.archery?.isActive;
  }

  private get canTakeOutWeapon(): boolean {
    return this.loadout?.weapon === 'bow'
      ? this.canToggleBow
      : (this.handWeapon?.canTakeOut ?? false);
  }

  private takeOutWeapon(): void {
    if (this.isWeaponOut || !this.canTakeOutWeapon) return;
    if (this.loadout?.weapon === 'bow') this.archery?.toggle();
    else this.handWeapon?.takeOut();
  }

  private useWeapon(): void {
    if (!this.loadout?.weapon) this.warnMissing(FIELD_NOTICES.noWeapon);
    else if (!this.isWeaponOut) {
      if (!this.warnBlocked('weapon')) this.takeOutWeapon();
    } else if (this.handWeapon) this.handWeapon.press();
    else this.aimControl?.toggleKeyAim();
  }

  private get canSwitchWeapon(): boolean {
    return (this.loadout?.weapons.length ?? 0) > 1;
  }

  private pauseWeapon(): void {
    if (this.isWeaponOut) this.isWeaponWaiting = true;
    this.stowWeapon();
  }

  private stowWeapon(): void {
    this.handWeapon?.putAway();
    this.archery?.putAway();
  }

  private returnWeapon(): void {
    const { player } = this;
    if (!this.isWeaponWaiting) return;
    if (!this.loadout?.weapon || this.isWeaponOut) {
      this.isWeaponWaiting = false;
      return;
    }
    if (
      !player ||
      player.isDowned ||
      player.isInBoat ||
      player.isSwimming ||
      player.isLaunched ||
      player.isControlLocked ||
      this.scope?.isActive ||
      this.yutaVisit?.isTalking ||
      this.shrineTravel?.isBusy ||
      this.ending
    )
      return;
    this.takeOutWeapon();
  }

  private readonly onSwitched = ({ id, key }: SwitcherPick): void => {
    const { archery, loadout } = this;
    const weapon = loadout?.weapons.find((owned) => owned === key);
    const arrow = ARCHERY.kinds.find((kind) => kind === key);
    switch (id) {
      case 'arrows':
        if (arrow) archery?.setKind(arrow);
        this.lessons.signal('arrowSwitched');
        break;
      case 'weapons':
        if (weapon) this.equipWeapon(weapon);
        break;
      case 'food':
        this.inventory.pin(key);
        break;
    }
  };

  private readonly switcherList = (id: SwitcherId): SwitcherList => {
    const { archery, inventory, loadout } = this;
    switch (id) {
      case 'arrows':
        return {
          items: INVENTORY_ARROWS.map(({ id: kind, name }) => ({
            key: kind,
            name,
            icon: INVENTORY_MENU.arrowArt.replace('{kind}', kind),
            note: '',
            tag: '',
            isLocked: !archery?.unlockedKinds.has(kind),
          })),
          current: archery?.kind ?? null,
        };
      case 'weapons':
        return {
          items: (loadout?.weapons ?? []).map((weapon) => ({
            key: weapon,
            name: TOOL_WHEEL.weaponLabels[weapon],
            icon: this.weaponArt(weapon),
            note: '',
            tag: '',
            isLocked: false,
          })),
          current: loadout?.weapon ?? null,
        };
      case 'food':
        return {
          items: inventory.quickFoods.map((food) => ({
            key: food.key,
            ...this.lookOf(food),
            tag: String(food.count),
            isLocked: false,
          })),
          current: inventory.quickFood?.key ?? null,
        };
    }
  };

  private equipWeapon(id: WeaponId): void {
    const { loadout, isWeaponOut } = this;
    if (!loadout) return;
    loadout.equip(id);
    this.save.set('loadout', loadout.saveState);
    if (isWeaponOut) this.takeOutWeapon();
  }

  private updateStickAir(delta: number): void {
    const { stick, bone, world } = this;
    const weapon = [stick, bone].find((one) => one?.isCutting(STICK.air.lead));
    this.stickAir?.update(
      delta,
      weapon?.held ?? null,
      weapon === bone ? BONE.airTo : STICK.air.to,
      this.airPreset,
      world.windLines?.wetness ?? 0,
    );
  }

  private updateSwordSlash(delta: number): void {
    const { sword, player } = this;
    if (!sword || !player) return;
    this.swordSlash?.update(delta, sword.held, sword.swing, player.position);
  }

  private readonly settleWeapons = (): void => {
    const { loadout } = this;
    if (!loadout) return;
    if (loadout.weapon !== 'sword') this.sword?.putAway();
    if (loadout.weapon !== 'stick') this.stick?.putAway();
    if (loadout.weapon !== 'bone') this.bone?.putAway();
    if (loadout.weapon !== 'bow') this.archery?.putAway();
    this.stick?.setForm(Math.max(0, loadout.stickLevel));
    this.groundSticks?.hide(loadout.sticks);
    this.groundMasks?.hide(loadout.masks);
  };

  private get stickInReach(): string | null {
    const { player, groundSticks } = this;
    if (!player || this.shrineHall) return null;
    return groundSticks?.inReach(player.position) ?? null;
  }

  private tryPickUpStick(): boolean {
    const { loadout, stickInReach } = this;
    if (!loadout || !stickInReach) return false;
    const level = loadout.stickLevel;
    loadout.earnStick(stickInReach);
    this.lessons.signal('stickPicked');
    this.save.set('loadout', loadout.saveState);
    this.soundEngine.play('stick_pickup', { position: this.player?.position });
    const isFirst = level < 0;
    if (isFirst || loadout.stickLevel === level)
      this.notices.showToast({
        text: isFirst
          ? firstStickText(loadout.weapon === 'stick')
          : stickCountText(loadout),
        icon: 'info',
        hold: 5.2,
      });
    else this.showStickCard(loadout);
    return true;
  }

  private get maskInReach(): MaskInfo | null {
    const { player } = this;
    if (!player || this.shrineTravel?.isBusy) return null;
    return this.groundMasks?.inReach(player.position) ?? null;
  }

  private hallPrompt(): string | null {
    if (this.canClaim()) return 'Activate the shrine';
    return this.maskInReach ? 'Pick up the mask' : null;
  }

  private tryPickUpMask(): boolean {
    const { loadout, maskInReach } = this;
    if (!loadout || !maskInReach) return false;
    const { id, name } = maskInReach;
    if (!loadout.earnMask(id)) return false;
    this.save.set('loadout', loadout.saveState);
    this.soundEngine.play('stick_pickup', { position: this.player?.position });
    this.notices.showCard({
      ...MASKS.card,
      name,
      stat: null,
      art: MASKS.art.replace('{id}', id),
    });
    return true;
  }

  private get boneInReach(): string | null {
    const { player, bonkies } = this;
    if (!player || this.shrineHall) return null;
    return bonkies?.weapons.inReach(player.position) ?? null;
  }

  private tryPickUpBone(): boolean {
    const { loadout, bonkies, boneInReach } = this;
    if (!loadout || !bonkies || !boneInReach) return false;
    bonkies.weapons.take(boneInReach);
    loadout.earnGear('bone');
    this.save.set('loadout', loadout.saveState);
    this.soundEngine.play('stick_pickup', { position: this.player?.position });
    const { card } = BONE;
    const text =
      loadout.weapon === 'bone'
        ? card.text
        : `${card.text} ${FIELD_NOTICES.stickEquip}`;
    this.notices.showCard({ ...card, text });
    return true;
  }

  private showStickCard({ stickLevel, weapon }: Loadout): void {
    const card = STICK.levels[stickLevel]?.card;
    if (!card) return;
    const text =
      weapon === 'stick'
        ? card.text
        : `${card.text} ${FIELD_NOTICES.stickEquip}`;
    this.notices.showCard({ ...card, text });
  }

  private putWeaponAway(): boolean {
    const weapon = this.handWeapon;
    if (weapon?.isOut) {
      weapon.putAway();
      this.lessons.signal('putAway');
      return true;
    }
    if (!this.archery?.isActive || !this.canToggleBow) return false;
    this.archery.putAway();
    this.lessons.signal('putAway');
    return true;
  }

  private warnMissing(text: string, id = text): void {
    if (!this.player) return;
    const { elapsed } = this.time;
    const last = this.missingAt.get(id) ?? -Infinity;
    if (elapsed - last < FIELD_NOTICES.missingRepeat) return;
    this.missingAt.set(id, elapsed);
    this.notices.showToast({ text, kind: 'warn', icon: 'info', hold: 3.6 });
  }

  private readonly warnNoFood = (): void => {
    this.warnMissing(FIELD_NOTICES.noFood);
  };

  private warnPad(): void {
    const isOnPad = this.springPads?.canUse ?? false;
    if (isOnPad && !this.wasOnPad && !this.hasGlider)
      this.warnMissing(FIELD_NOTICES.padNoGlider);
    this.wasOnPad = isOnPad;
  }

  private warnWall(): void {
    const { player, mount, regionUnlock } = this;
    const { navGrid } = this.world;
    if (!player || !navGrid || !regionUnlock) return;
    const isRiding = mount?.isRiding ?? false;
    const reach = isRiding ? REGIONS.wall.noticeRiding : REGIONS.wall.notice;
    const yaw = mount && isRiding ? mount.group.rotation.y : player.facing;
    const { x, z } = player.position;
    const ahead = navGrid.regionAt(
      x + Math.sin(yaw) * reach,
      z + Math.cos(yaw) * reach,
    );
    const text = player.isInBoat
      ? null
      : lockedLandText(navGrid.regionAt(x, z), ahead, regionUnlock);
    if (text && !this.wasAtWall) this.warnMissing(text);
    this.wasAtWall = text !== null;
  }

  private get canTorch(): boolean {
    return (
      this.handTorch !== null &&
      (!this.handTorch.isHandBusy || this.isWeaponOut) &&
      !(this.player?.isSwimming ?? false) &&
      !(this.shrineTravel?.isBusy ?? false) &&
      !(this.player?.isDowned ?? false)
    );
  }

  private updateTorch(delta: number): void {
    this.torchSwitch.update(this.world.dayNight.hour);
    const isAway = this.shrineTravel?.isBusy ?? false;
    const isFading = (this.player?.dissolve.amount ?? 0) > 0;
    this.handTorch?.update(
      delta,
      this.torchSwitch.isLit && !isAway && !isFading && !this.scope?.isActive,
      this.world.weather?.fireDamp ?? 0,
    );
  }

  private toggleTorch(): void {
    if (!this.canTorch) {
      this.warnBlocked('torch');
      return;
    }
    const { isWeaponOut: isSwap, torchSwitch } = this;
    this.stowWeapon();
    if (!isSwap || !torchSwitch.isLit) torchSwitch.toggle();
    if (torchSwitch.isLit) this.isWeaponWaiting = false;
  }

  private get canScope(): boolean {
    return (
      this.shrineHall === null &&
      !(this.shrineTravel?.isBusy ?? false) &&
      !(this.hurdleTrial?.isActive ?? false) &&
      !(this.archery?.isAiming ?? false) &&
      (this.loadout?.gear.has('scope') ?? false) &&
      (this.scope?.canUse ?? false)
    );
  }

  private hideMount(): void {
    const { mount, boat } = this;
    const isViewing = this.scope?.isViewing ?? false;
    if (mount) mount.group.visible = !(isViewing && mount.isRiding);
    if (boat) boat.group.visible = !(isViewing && boat.isRiding);
  }

  private readonly toggleScope = (): void => {
    if (this.scope?.isActive) this.scope.close();
    else if (this.canScope) {
      this.scope?.open();
      if (!this.scope?.isActive) return;
      this.pauseWeapon();
    } else if (this.loadout?.gear.has('scope')) this.warnBlocked('scope');
    else this.warnMissing(FIELD_NOTICES.noScope);
  };

  private get canPhoto(): boolean {
    const { player } = this;
    return (
      player !== null &&
      this.hasPlayBegun &&
      !player.isDowned &&
      player.dissolve.amount <= 0 &&
      !this.scope?.isActive &&
      !(this.shrineTravel?.isBusy ?? false) &&
      !(this.hurdleTrial?.isOver ?? false) &&
      (this.hurdleTrial?.cover ?? 0) <= 0
    );
  }

  private createPhotoMode(canvas: HTMLCanvasElement): PhotoMode {
    return new PhotoMode({
      camera: this.camera.instance,
      input: this.input,
      pointer: this.pointer,
      physics: this.physics,
      stage: {
        canvas,
        maxSize: this.renderer.instance.capabilities.maxTextureSize,
        frame: () => this.viewport,
        resize: (dpr) => {
          this.resizeDrawing(dpr);
        },
        draw: (delta, detail) => {
          this.drawPhoto(delta, detail);
        },
        drawLook: () => {
          this.postFx.drawPhotoLook(this.photoMode.look);
        },
        drawSheet: (looks, layout) => {
          this.postFx.drawPhotoSheet(looks, layout);
        },
      },
    });
  }

  private setPhoto(): void {
    const { photoMode, photoView } = this;
    this.album.load().catch(console.error);
    this.eventSounds.photo({ mode: photoMode.events, view: photoView.events });
    photoMode.events.on('opened', () => {
      this.input.releaseHeld();
      this.pause.add('photo');
      this.world.isFrozen = true;
      photoView.show(photoMode.look, this.photoCaption());
      this.lessons.signal('photoOpened');
    });
    photoMode.events.on('closed', () => {
      photoView.hide();
      this.world.isFrozen = false;
      this.postFx.hidePhoto();
      this.input.releaseHeld();
      this.pause.remove('photo');
    });
    photoMode.events.on('previewed', (sheet) => {
      photoView.showPreviews(sheet);
    });
    photoView.events.on('previews', (name) => {
      photoMode.previews = name;
    });
    photoView.events.on('look', (look) => {
      photoMode.look = look;
    });
    photoView.events.on('reset', () => {
      photoMode.reset();
      photoView.look = photoMode.look;
    });
    photoView.events.on('closed', () => {
      photoMode.close();
    });
    photoView.events.on('album', () => {
      photoMode.close();
      this.openInventory('album');
    });
    photoView.events.on('shutter', () => {
      this.shootPhoto().catch(console.error);
    });
  }

  private hideWorldMarks(): void {
    this.kiro?.hideMark();
    this.shio?.hideMark();
    this.wolves?.hideHealthBars();
    this.bonkies?.hideHealthBars();
    this.stickGuide?.hideArrow();
    this.deer?.hideHealthBars();
    this.bats?.hideHealthBars();
    this.bees?.hideHealthBars();
    this.itemTag.hide();
  }

  private openPhotoMode(): void {
    const { player } = this;
    if (!player || !this.canPhoto || this.pause.isPaused) return;
    this.photoMode.open({
      feet: this.cameraFocus(),
      heading: player.facing,
      heightField: this.world.heightField,
      floor: this.shrineHall ? player.position.y : -Infinity,
    });
  }

  private drawPhoto(delta: number, detail: PhotoDetail): void {
    const camera = this.camera.instance;
    if (this.shrineHall) {
      this.world.fog.followCamera(camera);
      this.shrineHall.viewFrom(camera.position, delta);
    } else this.world.viewFrom(this.cameraFocus(), camera, delta);
    this.archery?.viewFrom(camera.position);
    this.viewWater(delta);
    this.hideWorldMarks();
    this.postFx.showPhoto(this.photoMode.look, this.photoMode.lens, detail);
    this.postFx.update(0, this.world.dayNight.current.skyColor, false);
    this.render();
  }

  private async shootPhoto(): Promise<void> {
    const { album, photoMode, photoView } = this;
    if (this.isShooting) return;
    if (album.isFull) {
      photoView.showNote(PHOTO.text.full, true);
      return;
    }
    this.isShooting = true;
    const caption = this.photoCaption();
    const { words } = photoMode.look;
    photoView.flash();
    try {
      const { picture, thumb } = await photoMode.shoot(caption);
      const photo = await album.add({ ...caption, words, thumb }, picture);
      photoView.showPrint(photo.thumbUrl);
      photoView.showNote(PHOTO.text.saved);
    } catch (error) {
      console.error(error);
      photoView.showNote(PHOTO.text.failed, true);
    } finally {
      this.isShooting = false;
    }
  }

  private photoCaption(): PhotoCaption {
    const { shrineHall, player } = this;
    const { calendar, navGrid, shrines, weather } = this.world;
    const region =
      shrineHall?.region ??
      (player && navGrid
        ? navGrid.regionAt(player.position.x, player.position.z)
        : -1);
    const name = REGIONS.names[region];
    const outside = REGIONS.titles[region] ?? 'The sea';
    const when = [
      TITLE_SCREEN.seasonNames[calendar.season],
      `Day ${String(calendar.dayInSeason)}`,
      this.calendarRing.timeText.trim(),
    ];
    if (!shrineHall && weather?.isRaining) when.push('Rain');
    if (!shrineHall && weather?.isSnowing) when.push('Snow');
    return {
      place: shrineHall
        ? (shrines?.siteName(region) ?? `${name ?? ''} Shrine`)
        : outside,
      when: when.join(' · '),
      takenAt: Date.now(),
    };
  }

  private createScope(player: Player): Scope {
    const { input, pointer, world, markers } = this;
    const { probe } = this.postFx;
    const scope = new Scope({
      input,
      pointer,
      player,
      world,
      markers,
      probe,
    });
    scope.events.on('missed', (reason) => {
      this.notices.showToast({
        text: SCOPE.toasts[reason],
        kind: 'warn',
        icon: 'info',
      });
    });
    return scope;
  }

  private updateMinimap(delta: number): void {
    const { player } = this;
    if (!player) return;
    const isOutside = this.shrineHall === null;
    this.minimap.show(isOutside);
    this.hud.hasMinimap = isOutside;
    this.calendarRing.hidden = !isOutside;
    this.calendarPopup.hidden = !isOutside;
    if (!isOutside) return;
    const tameable = this.kiro?.isTamed ? null : this.wolves?.tameable;
    this.camera.instance.getWorldDirection(this.mapForward);
    this.minimap.update(delta, {
      position: player.position,
      forward: this.mapForward,
      mode: this.minimapMode,
      boat: this.boat?.group.position ?? null,
      horse: this.horseOnMap(),
      wolf: tameable?.agent ?? null,
      unlocked: this.regionUnlock?.unlocked ?? [],
      pins: this.markers.pins,
    });
    this.calendarRing.update(this.world.dayNight.hour);
    this.calendarPopup.update(this.world.dayNight.hour);
    this.calendarRing.isCalendarOpen = this.calendarPopup.isOpen;
  }

  private updateTrail(delta: number): void {
    const { player } = this;
    if (!player || this.shrineHall || this.arrival) return;
    if (this.trail.update(delta, player.position))
      this.save.set('trail', this.trail.saveState);
    if (this.exploration.visit(player.position.x, player.position.z))
      this.save.set('exploration', this.exploration.saveState);
  }

  private get mount(): Mount | null {
    return [this.horse, this.bear].find((mount) => mount?.isOut) ?? null;
  }

  private horseOnMap(): THREE.Vector3 | null {
    const { horse } = this;
    return horse?.isOut && !horse.isRiding ? horse.group.position : null;
  }

  private mapPosition(player: Player): THREE.Vector3 {
    const outside = this.shrineHall ? this.shrineTravel?.returnPoint : null;
    return outside ?? player.position;
  }

  private openMap(): void {
    const { player } = this;
    if (
      !player ||
      this.systemMenu.isOpen ||
      this.titleScreen.isOpen ||
      this.shrineTravel?.isBusy
    )
      return;
    this.mainMap.open(this.mapPosition(player));
  }

  private updateMainMap(timestamp: number): void {
    const { player } = this;
    if (!player) return;
    const position = this.mapPosition(player);
    const tameable = this.kiro?.isTamed ? null : this.wolves?.tameable;
    this.camera.instance.getWorldDirection(this.mapForward);
    this.mainMap.update(timestamp, {
      position,
      forward: this.mapForward,
      boat: this.boat?.group.position ?? null,
      horse: this.horseOnMap(),
      wolf: tameable?.agent ?? null,
      region: this.mapRegions?.regionAt(position.x, position.z) ?? -1,
      hour: this.world.dayNight.hour,
    });
  }

  private async loadMaps(player: Player): Promise<void> {
    const { regions, forestCover, calendar } = this.world;
    const unlock = this.regionUnlock;
    await this.assets.load(['mapRegions', 'mapHeights']);
    const mapRegions = new MapRegions(this.assets.get('mapRegions'));
    this.mapRegions = mapRegions;
    const loads = [this.minimap.load(player.position, mapRegions)];
    if (regions && forestCover && unlock && this.world.shrines) {
      loads.push(
        this.mainMap.load({
          renderer: this.renderer.instance,
          heights: this.assets.get('mapHeights'),
          regions: mapRegions,
          seeds: regions.seeds,
          shrines: this.world.shrines.positions,
          springs: this.springPads?.positions ?? null,
          cover: forestCover,
          unlock,
          calendar,
          isVillageSeen: (id) => this.villageTitles.hasSeen(id),
        }),
      );
      this.linkMap(unlock);
    }
    await Promise.all(loads);
  }

  private linkMap(unlock: RegionUnlock): void {
    unlock.events.on('unlock', ({ region }) => {
      const { player } = this;
      if (!player) return;
      const woken = unlock.sequence[unlock.unlocked.length - 2] ?? null;
      this.mainMap.playUnlock(region, woken, this.mapPosition(player));
    });
    unlock.events.on('finish', ({ region }) => {
      const { player } = this;
      if (player) this.mainMap.playWake(region, this.mapPosition(player));
    });
    this.mavi?.events.on('foodSpotted', (spot) => {
      this.markers.setFood(spot);
      this.notices.showToast({ text: MAVI.forager.toast, icon: 'feather' });
    });
    this.mavi?.events.on('foodGone', () => {
      this.markers.setFood(null);
    });
  }

  private updateHud(delta: number): void {
    const { player } = this;
    const isAway =
      this.shrineHall !== null || (this.shrineTravel?.isBusy ?? false);
    const hall = this.shrineHall;
    this.regionNag.show(!isAway && (this.regionUnlock?.isNagOpen ?? false));
    this.shrineHud.update(
      hall?.trial?.hud ?? null,
      this.camera.instance,
      player?.facing ?? 0,
      delta,
    );
    if (hall && !this.shrineTravel?.isBusy) this.introduceHall();
    if (player) this.buffBar.update(player.buffs.active, player.buffs.inUse);
    if (player && hall) {
      this.hearts.update(
        player.hearts,
        player.goldHearts,
        player.buffs.inUse.has('mending'),
      );
      this.objective.show(this.hallObjective(hall));
    } else if (player) {
      this.hearts.update(
        player.hearts,
        player.goldHearts,
        player.buffs.inUse.has('mending'),
      );
      const isTracked = this.objectiveTracker?.update(
        delta,
        player.position,
        this.camera.instance,
        isAway,
      );
      const hurdles = isAway ? null : hurdleObjective(this.hurdleTrial);
      if (hurdles) this.objective.show(hurdles);
      else if (this.objectiveTracker && isTracked) {
        const view = this.objectiveTracker.view;
        this.objective.show(view);
        const knowsKeys =
          !this.lessons.isEnabled || this.lessons.hasSeen('map');
        if (
          knowsKeys &&
          view?.route &&
          this.shrineKeys?.markRouteSeen(view.route)
        ) {
          this.notices.showToast({
            text:
              view.route === 'sky' && !this.hasGlider
                ? SHRINE_KEYS.skyNoGlider
                : SHRINE_KEYS.routeToasts[view.route],
            icon: 'map',
            hold: 5.2,
          });
          this.save.set('shrineKeys', this.shrineKeys.saveState);
        }
      }
    }
    const rest = petRestView(this.bear, this.kiro);
    this.petRest.update(rest);
    this.petHealth.update(isAway ? null : petHealthView(this.bear, this.kiro));
    this.updateTools();
    this.updateSwitcher();
    this.eating.update(delta, {
      hasPlayBegun: this.hasPlayBegun,
      isBlocked:
        this.pause.isPaused ||
        (this.yutaVisit?.isTalking ?? false) ||
        this.inventoryMenu.isOpen,
      isAway: this.shrineTravel?.isBusy ?? false,
    });
    this.controlHints.show(this.hintsView());
    this.hud.isScoped = this.scope?.isViewing ?? false;
    this.hud.isDowned = player?.isDowned ?? false;
    this.hud.isTitled = this.notices.isTitled;
    this.updatePetWheel(this.shrineHall ? null : rest, delta);
    const { mount } = this;
    const runner = mount?.isRiding && !mount.isDowned ? mount : player;
    if (player && runner)
      this.staminaWheel.update(
        runner.staminaFraction,
        runner.isExhausted,
        player.position,
        this.camera.instance,
        delta,
        player.buffs.inUse.has('steady'),
      );
    if (this.hasPlayBegun) this.levelTracker.update(delta);
    const isTopClear = this.hud.isClear && !this.shrineTravel?.isBusy;
    if (!isTopClear) this.progressPanel.close();
    this.levelUp.update(
      delta,
      isTopClear &&
        this.notices.isClear &&
        !(this.chests?.isRewardComing ?? false),
    );
    const navGrid = this.world.navGrid;
    const isBlocked =
      isAway ||
      this.arrival !== null ||
      (player?.isDowned ?? false) ||
      (this.ringTrial?.isRunning ?? false) ||
      (this.hurdleTrial?.isActive ?? false);
    this.villageTitles.update(
      delta,
      isAway ? null : (player?.position ?? null),
      isBlocked || !this.notices.isClear || this.isInyoThreatened(),
    );
    this.notices.update(delta, {
      region:
        player && navGrid && !isAway
          ? navGrid.regionAt(player.position.x, player.position.z)
          : -1,
      isInVillage: this.villageTitles.isInside,
      isBlocked,
      isHeld: isTopClear && this.levelUp.isPlaying,
    });
  }

  private updateTools(): void {
    const views = this.wheelViews();
    const cooldown = this.glider?.cooldownShare ?? 0;
    const inUse = TOOL_WHEEL.items.find(({ id }) => views[id].isActive);
    const isPacking = !inUse && cooldown > 0;
    const isShown = this.hasPlayBegun && !this.shrineTravel?.isBusy;
    this.weaponSlot.update({
      isShown: isShown && this.canSwitchWeapon,
      icon: TOOL_WHEEL.weaponIcons[this.loadout?.weapon ?? 'stick'],
      art: this.loadout?.weapon ? this.weaponArt(this.loadout.weapon) : null,
      isActive: false,
      cooldown: 0,
    });
    this.wheelSlot.update({
      isShown,
      icon:
        (inUse && (views[inUse.id].icon ?? inUse.icon)) ??
        (isPacking ? 'glide' : 'tool-wheel'),
      art: null,
      isActive: inUse !== undefined,
      cooldown: isPacking ? cooldown : 0,
    });
  }

  private weaponArt(weapon: WeaponId): string {
    const level = this.loadout?.stickLevel ?? 0;
    if (weapon === 'stick')
      return (STICK.levels[level] ?? STICK.levels[0]).card.art;
    return (weapon === 'bone' ? BONE.card : CHESTS.cards[weapon]).art;
  }

  private wheelViews(): WheelViews {
    const { loadout, glider } = this;
    const isGliding = this.hasGlider && (glider?.isGliding ?? false);
    const menu = {
      isUnlocked: true,
      isUsable: true,
      isActive: false,
    };
    return {
      weapon: this.weaponView(),
      glider: {
        isUnlocked: loadout?.gear.has('glider') ?? false,
        isUsable: this.hasGlider && (isGliding || (glider?.canDeploy ?? false)),
        isActive: isGliding,
      },
      scope: {
        isUnlocked: loadout?.gear.has('scope') ?? false,
        isUsable: this.canScope,
        isActive: false,
      },
      photo: { ...menu, isUsable: this.canPhoto },
      map: menu,
      inventory: menu,
      torch: {
        isUnlocked: true,
        isUsable: this.canTorch,
        isActive: this.canTorch && this.torchSwitch.isLit && !this.isWeaponOut,
      },
    };
  }

  private notedWheelViews(): WheelViews {
    const views = this.wheelViews();
    const noted = (id: BlockableItem): WheelItemView => ({
      ...views[id],
      note: this.blockedText(id)?.replace(/[[\]]/g, ''),
    });
    return {
      ...views,
      weapon: noted('weapon'),
      glider: noted('glider'),
      scope: noted('scope'),
      torch: noted('torch'),
    };
  }

  private weaponView(): WheelItemView {
    const weapon = this.loadout?.weapon ?? null;
    const isActive = this.isWeaponOut;
    return {
      isUnlocked: weapon !== null,
      isUsable: isActive || this.canTakeOutWeapon,
      isActive,
      ...(weapon && {
        label: TOOL_WHEEL.weaponLabels[weapon],
        icon: TOOL_WHEEL.weaponIcons[weapon],
        art: TOOL_WHEEL.weaponArts[weapon],
      }),
    };
  }

  private toggleProgress(): void {
    if (this.progressPanel.close()) return;
    if (
      !this.player ||
      !this.hasPlayBegun ||
      !this.hud.isClear ||
      this.pause.isPaused ||
      this.hurdleTrial?.isOver ||
      this.shrineTravel?.isBusy
    )
      return;
    this.calendarPopup.close();
    this.progressPanel.show(this.completion);
  }

  private openWheel(): void {
    if (
      !this.player ||
      !this.hasPlayBegun ||
      this.pause.isPaused ||
      this.scope?.isActive ||
      this.hurdleTrial?.isOver ||
      this.shrineTravel?.isBusy
    )
      return;
    this.calendarPopup.close();
    this.progressPanel.close();
    this.toolWheel.show(this.notedWheelViews());
  }

  private useWheelItem(id: WheelItemId): void {
    switch (id) {
      case 'weapon':
        if (!this.putWeaponAway()) this.useWeapon();
        break;
      case 'glider':
        this.toggleGlide();
        break;
      case 'scope':
        this.toggleScope();
        break;
      case 'photo':
        this.openPhotoMode();
        break;
      case 'map':
        this.openMap();
        break;
      case 'inventory':
        this.openInventory();
        break;
      case 'torch':
        this.toggleTorch();
        break;
    }
  }

  private updateDiscovery(delta: number): void {
    const player = this.player;
    if (!player || this.arrival) return;
    this.travel.update(
      player.position,
      player,
      this.shrineHall !== null || (this.shrineTravel?.isBusy ?? false),
    );
    if (this.isChestLock && !this.chests?.isOpening) {
      this.isChestLock = false;
      player.isControlLocked = false;
    }
    this.warnFirstWolf(player);
    this.warnEarlyWolf(player);
    this.updateRescue(delta);
    if (player.isMoving) this.lessons.signal('moved');
    if (player.isSprinting && player.isMoving) this.lessons.signal('sprinted');
    if (this.archery?.isActive) this.lessons.signal('bowDrawn');
    if (this.archery?.isAiming) this.lessons.signal('aimed');
    this.lessons.offer('firstSteps');
    this.stickGuide?.update(delta);
    if (this.lessons.hasSeen('firstSteps')) this.lessons.offer('map');
    if (this.lessons.hasSeen('map')) this.lessons.offer('toolWheel');
    if (
      this.loadout?.gear.has('scope') &&
      !this.shrineHall &&
      !this.hurdleTrial?.isActive
    )
      this.lessons.offer('scope');
    else this.lessons.withdraw('scope');
    if (this.scope?.isActive) this.lessons.signal('scopeOpened');
    if (
      this.lessons.hasSeen('toolWheel') &&
      this.canPhoto &&
      !this.shrineHall &&
      this.world.dayNight.phase === 'dusk'
    )
      this.lessons.offer('photo');
    else this.lessons.withdraw('photo');
    this.teachWeapon();
    if (!this.shrineHall && this.hasGlider && this.glider?.canDeploy)
      this.lessons.offer('glide');
    else this.lessons.withdraw('glide');
    if (this.glider?.isGliding) this.lessons.signal('glided');
    if (!this.horse?.isOut || this.horse.isDowned || this.shrineHall)
      this.lessons.withdraw('callHorse');
    else if (this.horse.isCallHintDue) this.lessons.offer('callHorse');
    if (this.horse?.isRiding) this.lessons.offer('riding');
    else this.lessons.withdraw('riding');
    if (this.horse?.isRiding && this.horse.speed > 0)
      this.lessons.signal('horseMoved');
    if (this.horse?.isGalloping) this.lessons.signal('horseGalloped');
    if (this.bear?.isRiding) this.lessons.offer('ridingKuma');
    else this.lessons.withdraw('ridingKuma');
    if (this.bear?.isRiding && this.bear.speed > 0)
      this.lessons.signal('kumaMoved');
    if (this.bear?.isGalloping) this.lessons.signal('kumaRan');
    if (this.kiro?.canHunt) this.lessons.offer('kiro');
    else this.lessons.withdraw('kiro');
    if (this.shio?.canHunt) this.lessons.offer('shio');
    else this.lessons.withdraw('shio');
    if (this.archery?.isActive && this.archery.unlockedKinds.size > 1)
      this.lessons.offer('arrows');
    const downed = this.wolves?.tameable;
    const isNearDowned =
      !!downed &&
      !this.kiro?.isTamed &&
      Math.hypot(downed.x - player.position.x, downed.z - player.position.z) <
        LESSONS.tameDistance;
    if (isNearDowned) this.lessons.preempt('tame');
    else this.lessons.withdraw('tame');
    if (player.hearts >= PLAYER.health.max) this.lessons.withdraw('heal');
    else if (!isNearDowned) this.lessons.offer('heal');
    this.lessons.update(delta, {
      isCalm:
        (!this.shrineHall || this.isRewardTaken) &&
        !this.shrineTravel?.isBusy &&
        (this.wolves?.huntingWolves ?? 0) === 0 &&
        !this.bonkies?.isFighting &&
        !this.notices.isBusy &&
        !this.chests?.isOpening &&
        !this.bats?.isAttacking &&
        !this.areBeesAngry &&
        !this.yutaVisit?.isTalking &&
        !this.hurdleTrial?.isOver &&
        !(this.mount?.isRiding && this.mount.isSwimming) &&
        !player.isDowned,
      isOnFoot:
        player.isGrounded &&
        !player.isGliding &&
        !player.isCarried &&
        !player.isSwimming,
      holds: {
        bowDrawn: (this.archery?.isActive ?? false) || this.isWeaponWaiting,
        aimed: this.archery?.isAiming ?? false,
        weaponDrawn: (this.handWeapon?.isOut ?? false) || this.isWeaponWaiting,
      },
    });
  }

  private readonly onChestOpening = (): void => {
    const player = this.player;
    if (!player || player.isControlLocked) return;
    player.isControlLocked = true;
    this.isChestLock = true;
  };

  private readonly onChestOpened = (spot: ChestSpot): void => {
    const reward = CHESTS.rewards[spot.reward];
    if (reward.kind === 'horo') this.earnHoro(reward.at);
    else if (reward.kind === 'food')
      this.inventory.add(reward.food, reward.count);
    else if (this.loadout) giveReward(this.loadout, reward);
    this.showRewardCard(spot.reward);
    if (this.loadout) this.save.set('loadout', this.loadout.saveState);
    if (this.chests) this.save.set('chests', this.chests.saveState);
  };

  private restoreRewards(chests: Chests, loadout: Loadout): void {
    for (const { id, reward } of chests.spots)
      if (chests.isOpened(id)) giveReward(loadout, CHESTS.rewards[reward]);
  }

  private readonly onOutfitEarned = ({
    outfit,
    reason,
  }: EarnedOutfit): void => {
    if (!this.loadout?.earnOutfit(outfit)) return;
    this.showOutfitCard(outfit, OUTFITS[outfit].name, reason);
  };

  private showOutfitCard(outfit: OutfitId, name: string, reason: string): void {
    const card = { kicker: 'Outfit', name, stat: null, text: reason };
    const fallback = OUTFITS[outfit].art ?? '';
    this.notices.showCardWhenReady(
      this.inventoryMenu
        .outfitIcon(outfit)
        .catch(() => fallback)
        .then((icon) => ({ ...card, art: icon || fallback })),
    );
  }

  private showPetOutfitCard(outfit: OutfitId): void {
    this.showOutfitCard(
      outfit,
      OUTFITS[outfit].name,
      'A new outfit. Wear it from Outfits in the Inventory.',
    );
  }

  private readonly onMilestone = (milestone: TravelMilestone): void => {
    this.grantMilestone(milestone);
    const { card, companion, outfit } = milestone;
    if (!companion && outfit) {
      this.showOutfitCard(outfit, card.name, card.text);
      return;
    }
    this.notices.showCard(card);
    if (companion && outfit) this.showPetOutfitCard(outfit);
  };

  private earnHoro(at: { x: number; z: number; yaw: number }): void {
    const { horse, loadout } = this;
    if (!loadout) return;
    horse?.waitAt(at);
    loadout.earnCompanion('horo');
    if (horse) this.save.set('horse', horse.snapshot);
    this.save.set('loadout', loadout.saveState);
    if (horse?.isOut)
      this.lessons.offer('callHorse', RING_TRIAL.callLessonDelay);
  }

  private earnFinaleOutfit(): void {
    const { outfit, reason } = ACHIEVEMENTS.finale;
    if (this.loadout?.earnOutfit(outfit))
      this.showOutfitCard(outfit, OUTFITS[outfit].name, reason);
  }

  private grantMilestone(milestone: TravelMilestone): void {
    if (milestone.companion) this.loadout?.earnCompanion(milestone.companion);
    if (milestone.outfit) this.loadout?.earnOutfit(milestone.outfit);
  }

  private readonly showRewardCard = (id: RewardId): void => {
    this.shownReward = id;
    const card = CHESTS.cards[id];
    const reward = CHESTS.rewards[id];
    if (reward.kind === 'outfit') {
      this.showOutfitCard(reward.outfit, card.name, card.text);
      return;
    }
    this.notices.showCard(card);
  };

  private readonly onCardClosed = (): void => {
    this.chests?.releaseGlow();
    const reward = this.shownReward ? CHESTS.rewards[this.shownReward] : null;
    this.shownReward = null;
    if (reward?.kind === 'gear' && reward.gear === 'bow')
      this.lessons.offer('bow');
  };

  private linkSounds(): void {
    const { eventSounds, playerSounds, player, landingDust } = this;
    if (player) {
      playerSounds.attach(player);
      player.events.on('jumped', () => {
        playerSounds.onJump();
      });
      player.events.on('respawned', () => {
        playerSounds.onRespawn();
      });
      playerSounds.events.on('stepped', (at) => {
        if (!this.shrineHall) this.playerSplashes?.step(at);
        this.poolSplashes?.step(at);
      });
    }
    landingDust?.events.on('landed', (strength) => {
      playerSounds.onLand(strength);
    });
    if (this.archery) eventSounds.archery(this.archery.events);
    if (this.scope) eventSounds.scope(this.scope.events);
    eventSounds.animals({
      rabbits: this.rabbits?.events ?? null,
      deer: this.deer?.events ?? null,
      critters: this.beachCritters?.events ?? null,
      koi: this.koi?.events ?? null,
      bees: this.bees?.events ?? null,
      wolves: this.wolves?.events ?? null,
      herons: this.herons?.events ?? null,
      ducks: this.ducks?.events ?? null,
    });
    eventSounds.pets({
      kiro: this.kiro?.events ?? null,
      loadout: this.loadout?.events ?? null,
    });
    eventSounds.items({
      forage: this.forage?.events ?? null,
      chests: this.chests?.events ?? null,
      keys: this.shrineKeys?.events ?? null,
      bones: this.world.bones?.events ?? null,
      boat: this.boat?.events ?? null,
    });
    eventSounds.world({
      bloodMoon: this.world.bloodMoon.events,
      aurora: this.world.aurora.events,
      achievements: this.achievements.events,
      travel: this.travel.events,
    });
    if (this.world.villages) eventSounds.villages(this.world.villages.events);
    if (this.world.weather)
      eventSounds.weather(this.world.weather.lightning.events);
    if (this.bats) eventSounds.bats(this.bats.events);
    if (this.springPads) eventSounds.springPads(this.springPads.events);
    eventSounds.shrines({
      travel: this.shrineTravel?.events ?? null,
      regionUnlock: this.regionUnlock?.events ?? null,
    });
  }

  private lookOf(food: QuickFood): QuickFoodLook {
    const effect = this.cooking.quickEffect(food);
    const parts: string[] = [];
    if (effect.hearts > 0) parts.push(`Heals ${String(effect.hearts)}`);
    const buffs = Object.keys(effect.buffs) as BuffId[];
    if (buffs.length > 0)
      parts.push(buffs.map((id) => BUFFS.list[id].name).join(', '));
    if (effect.stamina > 0) parts.push(BUFFS.wind.name);
    return {
      name: effect.name,
      icon:
        food.kind === 'raw'
          ? (FOOD.find((entry) => entry.id === food.id)?.icon ?? '')
          : this.inventoryMenu.dishIcon(food.stack),
      note: parts.join(' · '),
    };
  }

  private linkBuffs(player: Player): void {
    const { buffs } = player;
    buffs.events.on('added', ({ id, time, source }) => {
      this.buffBar.add(id, time, source);
    });
    buffs.events.on('ended', (id) => {
      this.buffBar.remove(id);
      const buff = BUFFS.list[id];
      this.notices.showToast({
        text: `${buff.name} ended`,
        icon: buff.icon,
      });
    });
    buffs.events.on('cleared', () => {
      this.buffBar.clear();
    });
    buffs.events.on('triggered', (id) => {
      this.buffBar.flash(id);
      if (id === 'guard') this.hearts.guard();
    });
  }

  private get isRewardTaken(): boolean {
    const state = this.shrineHall?.reward.state;
    return state === 'done' || state === 'complete';
  }

  private teachWeapon(): void {
    const { lessons, loadout } = this;
    if (this.handWeapon?.isOut) lessons.signal('weaponDrawn');
    if (loadout?.weapon === 'bow') lessons.offer('bow');
    else lessons.withdraw('bow');
    if (loadout?.weapon && loadout.weapon !== 'bow') lessons.offer('weapon');
    else lessons.withdraw('weapon');
    if (loadout?.weapon === 'sword' && lessons.hasSeen('weapon'))
      lessons.offer('spin');
    else lessons.withdraw('spin');
  }

  private linkLessons(player: Player, archery: Archery, kiro: Kiro): void {
    player.events.on('jumped', () => {
      this.lessons.signal('jumped');
    });
    player.events.on('respawned', () => {
      if (!this.loadout?.weapon) this.showWeaponHint();
    });
    archery.events.on('fired', () => {
      this.lessons.signal('shot');
    });
    kiro.events.on('tamed', () => {
      this.lessons.signal('wolfDecided');
    });
  }

  private showWeaponHint(): void {
    this.notices.showToast({
      text: FIELD_NOTICES.noWeapon,
      kind: 'warn',
      icon: 'info',
      hold: FIELD_NOTICES.wakeHold,
    });
  }

  private warnFirstWolf(player: Player): void {
    const { bear, loadout, lessons } = this;
    const canKumaFight = !!bear?.isOut && !bear.isRiding && !bear.isDowned;
    const isKumaDue = canKumaFight && !lessons.isKumaTipped;
    const isBowDue =
      !canKumaFight && !lessons.isWolfWarned && !!loadout?.gear.has('bow');
    if ((!isKumaDue && !isBowDue) || !this.isWolfInView(player)) return;
    if (isKumaDue) lessons.markKumaTipped();
    else lessons.markWolfWarned();
    const text = isKumaDue
      ? FIELD_NOTICES.kumaFights
          .replace('{ride}', keyLabel(KEY_BINDINGS.ride[0]))
          .replace('{attack}', keyLabel(KEY_BINDINGS.jump[0]))
      : this.wolfTip;
    this.notices.showToast({ text, kind: 'warn', icon: 'paw', hold: 5.2 });
  }

  private warnEarlyWolf(player: Player): void {
    if (this.isEarlyWolfTipped || this.hasBow || !this.isWolfInView(player))
      return;
    this.isEarlyWolfTipped = true;
    const text = this.loadout?.weapon
      ? this.wolfTip
      : FIELD_NOTICES.chestLocked.wolfNoStick;
    this.notices.showToast({ text, kind: 'warn', icon: 'paw', hold: 5.2 });
  }

  private get wolfTip(): string {
    const { wolfScent, sentryTip, sentryArmed } = FIELD_NOTICES;
    const closeTip = this.isWeaponOut ? sentryArmed : sentryTip;
    const tip = this.loadout?.weapon === 'bow' ? wolfScent : closeTip;
    return tip.replaceAll('{weapon}', keyLabel(KEY_BINDINGS.weapon[0]));
  }

  private isWolfInView(player: Player): boolean {
    const { x, z } = player.position;
    const wolf = this.wolves?.threat(x, z);
    if (!wolf) return false;
    const near = FIELD_NOTICES.wolfNear;
    if ((wolf.x - x) ** 2 + (wolf.z - z) ** 2 > near * near) return false;
    this.wolfSeen.set(wolf.x, wolf.y + Game.WOLF_SEEN_LIFT, wolf.z);
    this.wolfSeen.project(this.camera.instance);
    const { x: screenX, y: screenY, z: depth } = this.wolfSeen;
    return depth < 1 && Math.abs(screenX) <= 0.8 && Math.abs(screenY) <= 0.85;
  }

  private nameSubjects({ spotter }: Scope): void {
    const { subjects } = SCOPE;
    const { world, koi, bees, springPads, kiro } = this;
    const { beachCritters: critters } = this;
    spotter.addBodies(subjects.rabbit, () => this.rabbits?.bodies ?? []);
    spotter.addBodies(subjects.heron, () => this.herons?.bodies ?? []);
    spotter.addBodies(subjects.duck, () => this.ducks?.bodies ?? []);
    for (const kind of ['stag', 'doe', 'fawn'] as const)
      spotter.addBodies(
        subjects[kind],
        () => this.deer?.bodiesOf(DEER_ROLE[kind]) ?? [],
      );
    spotter.addBodies(subjects.bat, () => this.bats?.bodies ?? []);
    spotter.addBodies(subjects.wolf, () => this.wolves?.bodies ?? []);
    spotter.addBodies(subjects.crab, () => critters?.crabs.bodies ?? []);
    spotter.addBodies(subjects.turtle, () => critters?.turtles.bodies ?? []);
    spotter.addBodies(subjects.wolf, () =>
      kiro && !kiro.isTamed ? kiro.bodies : [],
    );
    for (const { id } of EAGLE.birds)
      spotter.addBodies(subjects[id], () => this.eagles?.bodiesOf(id) ?? []);
    spotter.addBodies(subjects.mavi, () => this.mavi?.bodies ?? []);
    spotter.addBodies(subjects.reva, () => this.reva?.bodies ?? []);
    spotter.addBodies(subjects.shio, () =>
      this.shio?.isOut ? [this.shio.root] : [],
    );
    spotter.addBodies(subjects.kiro, () =>
      kiro?.isTamed && kiro.isOut ? kiro.bodies : [],
    );
    spotter.addBodies(subjects.horo, () =>
      this.horse ? [this.horse.group] : [],
    );
    spotter.addBodies(subjects.kuma, () =>
      [this.bear?.group, this.yutaVisit?.kumaBody].filter(
        (body) => body !== undefined,
      ),
    );
    spotter.addBodies(subjects.yuta, () => {
      const body = this.yutaVisit?.yutaBody;
      return body ? [body] : [];
    });
    spotter.addBodies(subjects.boat, () =>
      this.boat ? [this.boat.group] : [],
    );
    spotter.addBodies(subjects.chest, () => this.chests?.group.children ?? []);
    for (const building of world.shrines?.buildings ?? []) {
      const look = {
        name: building.name,
        lift: SHRINES.targetHeight / 2,
        radius: SHRINES.targetHeight / 2,
      };
      spotter.addBodies(look, () => [building]);
    }
    spotter.add({
      forEachSubject: (see) => {
        koi?.forEachLive((position) => {
          see(subjects.koi, position, null);
        });
        bees?.hives.forEachWhole((centre) => {
          see(subjects.beehive, centre, null);
        });
        bees?.forEachLoose((position) => {
          see(subjects.bee, position, null);
        });
        world.butterflies?.forEachShown((position) => {
          see(subjects.butterfly, position, null);
        });
        world.fireflies?.forEachShown((position) => {
          see(subjects.firefly, position, null);
        });
      },
    });
    this.nameBonkies(spotter);
    this.nameFood(spotter);
    if (springPads) this.nameSprings(spotter, springPads.positions);
  }

  private nameBonkies(spotter: ScopeSpotter): void {
    const feet = new THREE.Vector3();
    spotter.add({
      forEachSubject: (see) => {
        this.bonkies?.forEachUp((x, y, z) => {
          see(SCOPE.subjects.bonkie, feet.set(x, y, z), null);
        });
      },
    });
  }

  private nameFood(spotter: ScopeSpotter): void {
    const looks = new Map<string, ScopeLook>();
    const feet = new THREE.Vector3();
    spotter.add({
      forEachSubject: (see) => {
        this.forage?.forEachReady((spot) => {
          let look = looks.get(spot.food);
          if (!look) {
            const name = FOOD.find(({ id }) => id === spot.food)?.name;
            if (name === undefined) return;
            look = { ...SCOPE.food[spot.item], name };
            looks.set(spot.food, look);
          }
          see(look, feet.set(spot.x, spot.y, spot.z), null);
        });
      },
    });
  }

  private nameSprings(spotter: ScopeSpotter, positions: Float32Array): void {
    const spots: THREE.Vector3[] = [];
    for (let i = 0; i < positions.length; i += 2) {
      const x = positions[i] ?? 0;
      const z = positions[i + 1] ?? 0;
      const y = this.world.heightField?.getHeight(x, z) ?? 0;
      spots.push(new THREE.Vector3(x, y, z));
    }
    spotter.add({
      forEachSubject: (see) => {
        for (const spot of spots) see(SCOPE.subjects.spring, spot, null);
      },
    });
  }

  private linkKiroNotices(kiro: Kiro): void {
    kiro.events.on('worn', () => {
      this.notices.showToast({ text: FIELD_NOTICES.kiroWorn, icon: 'paw' });
    });
    kiro.events.on('waitsOnShore', () => {
      this.notices.showToast({ text: FIELD_NOTICES.kiroShore, icon: 'paw' });
    });
    kiro.events.on('lostTrail', () => {
      this.notices.showToast({
        text: FIELD_NOTICES.kiroLostTrail,
        icon: 'paw',
      });
    });
  }

  private linkRevaNotices(reva: Reva): void {
    reva.events.on('struck', (isLured) => {
      if (!isLured) return;
      this.notices.showToast({
        text: FIELD_NOTICES.revaStruck,
        icon: 'feather',
      });
    });
  }

  private createChests(): Chests {
    const heightField = this.world.heightField;
    if (!heightField) throw new Error('Chests need the loaded terrain');
    const chests = new Chests({
      scene: this.world.scene,
      physics: this.physics,
      heightField,
      surfaceTop: (x, z) => this.world.surfaceTop(x, z),
      model: this.assets.get('chestModel'),
      save: this.save.get('chests'),
    });
    if (this.hasBow) chests.unseal(WOLVES.wild.sentry.chest);
    chests.events.on('opening', this.onChestOpening);
    chests.events.on('opened', this.onChestOpened);
    chests.events.on('shoved', ({ x, z }) => {
      this.player?.setPush(x, z);
    });
    return chests;
  }

  private updateOutsideAfterCamera(focus: THREE.Vector3, delta: number): void {
    const locked = this.mount?.target ?? this.handWeapon?.target ?? null;
    const sight = this.archery?.sight ?? null;
    for (const foes of [this.wolves, this.bonkies]) {
      if (!foes) continue;
      foes.locked = locked;
      foes.sight = sight;
    }
    this.pulledFoe.update(delta);
    this.wolves?.update(delta);
    this.fightView.update(delta, this.isInyoHunted(), focus);
    this.kiro?.update(delta);
    const { hour, timing } = this.world.dayNight;
    const night = nightShare(hour, timing.sunrise, timing.sunset);
    if (this.hasPlayBegun) this.bonkies?.update(delta, night);
    this.bearEyes.update(night);
    this.boat?.lightEyes(night);
    this.eagles?.update(delta, night);
    this.mavi?.update(delta);
    this.yutaVisit?.update(delta, this.world.weather?.fireDamp ?? 0);
    this.shio?.update(delta);
    this.reva?.update(delta);
    this.world.update(focus, this.camera.instance, delta);
    this.world.shrines?.update(focus, this.camera.instance, delta, hour);
    if (this.player) {
      this.preloadNearShrine(this.player);
      this.world.trackFeet(
        focus,
        this.camera.instance,
        this.player.isGrounded && this.player.isMoving,
        delta,
      );
      this.world.updateWeather(this.player, this.camera.instance, delta);
    }
    if (!this.shrineTravel?.isBusy) {
      this.warnPad();
      this.warnWall();
      const prompt = this.outsidePrompt();
      if (prompt) this.shrinePrompt.show(prompt);
      else
        this.shrinePrompt.showLocked(
          this.ridingChestText ?? this.lockedChestText(),
        );
      if (this.hurdleTrial?.guide === 'call')
        this.ridePrompt.show(FIELD_NOTICES.hurdlesCall, 'whistle');
      else this.ridePrompt.show(this.ridePromptText(), 'ride');
    }
    this.updateItemTag(delta);
    this.showOrderPrompts();
  }

  private updateItemTag(delta: number): void {
    const spot = this.nearestItem();
    if (spot) this.itemTag.show(spot, this.knownName(spot));
    this.itemTag.update(delta);
  }

  private knownName({ kind, id }: ItemSpot): string | null {
    if (kind === 'stick')
      return this.loadout?.sticks.size ? ITEM_TAG.stick : null;
    if (kind === 'bone')
      return this.loadout?.gear.has('bone') ? ITEM_TAG.bone : null;
    if (kind === 'mask') return this.maskName(id);
    if (!this.inventory.hasFound(id)) return null;
    return FOOD.find((food) => food.id === id)?.name ?? null;
  }

  private maskName(id: string): string | null {
    if (!this.loadout?.masks.size) return null;
    return MASKS.list.find((mask) => mask.id === id)?.name ?? null;
  }

  private nearestItem(): ItemSpot | null {
    const { player } = this;
    if (
      !player ||
      player.isDowned ||
      this.mount?.isRiding ||
      this.boat?.isRiding ||
      this.scope?.isActive ||
      this.hurdleTrial?.isActive ||
      this.shrineTravel?.isBusy
    )
      return null;
    const feet = player.position;
    const { within, heightGap } = ITEM_TAG;
    let nearest: ItemSpot | null = null;
    let nearestDistance = Infinity;
    for (const spot of [
      this.groundSticks?.nearestItem(feet, within),
      this.bonkies?.weapons.nearestItem(feet, within),
      this.groundMasks?.nearestItem(feet, within),
      this.bees?.nearestItem(within),
      this.forage?.nearestItem(feet, within),
      this.forage?.goldcap.nearestItem(feet, within),
    ]) {
      if (!spot || Math.abs(spot.y - feet.y) > heightGap) continue;
      const distance = Math.hypot(spot.x - feet.x, spot.z - feet.z);
      if (distance >= nearestDistance) continue;
      nearest = spot;
      nearestDistance = distance;
    }
    return nearest;
  }

  private updatePetWheel(rest: PetRestView | null, delta: number): void {
    const position = rest?.position ?? this.player?.position;
    if (!position) return;
    this.petWheel.update(
      rest ? 1 - rest.left / rest.total : 1,
      rest !== null,
      position,
      this.camera.instance,
      delta,
      false,
    );
  }

  private showOrderPrompts(): void {
    this.petCall.show(this.orderPrompt());
  }

  private orderPrompt(): PetCallView | null {
    const { kiroFinds, shioFinds, sendToHunt } = FIELD_NOTICES;
    if (this.scope?.isActive) return null;
    if (this.shio?.canHunt)
      return { text: shioFinds, icon: 'paw', action: sendToHunt };
    if (this.kiro?.canHunt)
      return { text: kiroFinds, icon: 'paw', action: sendToHunt };
    return null;
  }

  private handleWeaponInput(): void {
    const archery = this.archery;
    if (!archery) return;
    if (this.input.wasPressed('weapon') || this.swordControl.wasClicked)
      this.useWeapon();
    this.aimControl?.update();
  }

  private updateSwitcher(): void {
    const archery = this.archery;
    this.switcher.isAvailable =
      archery !== null &&
      this.hasPlayBegun &&
      !this.pause.isPaused &&
      !this.yutaVisit?.isTalking &&
      !this.scope?.isActive &&
      !this.hurdleTrial?.isOver &&
      !this.shrineTravel?.isBusy &&
      !this.player?.isDowned;
    if (archery) this.arrowChip.update(archery.kind, archery.isActive);
  }

  private hintsView(): ControlHintsView | null {
    if (this.pause.isPaused || this.lessons.isOnScreen) return null;
    const { archery, glider } = this;
    const { mount } = this;
    if (mount?.isRiding) {
      if (mount.isSwimming) return null;
      return mount === this.horse ? 'riding' : 'ridingBear';
    }
    if (archery?.isActive) {
      if (this.aimControl?.isMouseAiming) return 'aimMouse';
      return archery.isAiming ? 'aimKey' : 'bow';
    }
    if (this.handWeapon?.isOut) return this.loadout?.weapon ?? null;
    if (this.hasGlider && glider?.isGliding) return 'gliding';
    return !this.shrineHall && this.horse?.isCallHintDue ? 'callHorse' : null;
  }

  private updateArchery(delta: number): void {
    if (!this.archery) return;
    this.archery.update(
      delta,
      this.camera.instance.position,
      this.airPreset,
      this.world.windLines?.wetness ?? 0,
    );
    this.camera.setAiming(this.archery.wantsAimCamera);
    const { fog } = this.world;
    fog.setPoisonZoneCount(
      this.archery.writePoisonZones(fog.poisonCenters, fog.poisonStrengths),
    );
  }

  private aim(): void {
    const { archery, player } = this;
    if (!archery || !player) return;
    const camera = this.camera.instance;
    archery.updateAimPoint(camera);
    player.syncAimFacing(
      archery.aimPointValid ? archery.aimPoint : null,
      this.camera.yaw,
      this.camera.pitch,
    );
    archery.launch(camera);
  }

  private get warmBodies(): THREE.Object3D[] {
    return [
      this.rabbits?.root,
      this.deer?.root,
      this.wolves?.root,
      this.herons?.root,
      this.ducks?.root,
      this.bats?.root,
      this.beachCritters?.root,
      this.koi?.mesh,
      this.bees?.swarm.mesh,
      this.world.butterflies?.mesh,
      this.world.fireflies?.mesh,
      this.mavi?.root,
      this.eagles?.root,
      this.shio?.root,
      this.reva?.root,
      this.horse?.group,
      this.bear?.group,
      this.yutaVisit?.kumaBody,
      this.yutaVisit?.yutaBody,
      ...(this.kiro?.bodies ?? []),
    ].filter((body) => body !== undefined);
  }

  private updatePostFx(delta: number): void {
    const isHeatOn = this.scope?.isViewing === true && this.scope.isHeatOn;
    this.postFx.showHeat(isHeatOn ? this.warmBodies : null);
    this.postFx.update(
      delta,
      this.world.dayNight.current.skyColor,
      this.mount?.isGalloping === true ||
        (this.player?.isTryingToSprintOnLand ?? false),
    );
    this.camera.setFovBoost(this.postFx.fovBoost);
  }

  private saveWorld(delta: number): void {
    this.sinceSave += delta;
    if (this.sinceSave < Game.SAVE_INTERVAL) return;
    this.sinceSave = 0;
    this.handToSave();
  }

  private carriedExit(): THREE.Vector3 | null {
    if (this.boat?.isRiding) return this.boat.disembarkPosition();
    if (this.mount?.isRiding) return this.mount.standSpot();
    return null;
  }

  private savePlayer(): void {
    const player = this.player;
    if (!player) return;
    const { safeMinY, safeMaxY } = PLAYER.spawn;
    const position =
      this.shrineTravel?.returnPoint ?? this.carriedExit() ?? player.position;
    if (
      !Number.isFinite(position.x) ||
      position.y < safeMinY ||
      position.y > safeMaxY
    ) {
      return;
    }
    this.save.set('player', {
      x: position.x,
      y: position.y,
      z: position.z,
      yaw: player.facing,
      ...player.vitals,
      camera: this.camera.orientation,
    });
  }

  private handToSave(): void {
    if (this.arrival) return;
    this.save.set('time', this.world.timeSnapshot());
    this.savePlayer();
    if (this.boat) this.save.set('boat', this.boat.snapshot);
    if (this.horse) this.save.set('horse', this.horse.snapshot);
    if (this.bear) this.save.set('bear', this.bear.snapshot);
    if (this.kiro) this.save.set('kiro', this.kiro.saveState);
    if (this.loadout) this.save.set('loadout', this.loadout.saveState);
    if (this.chests) this.save.set('chests', this.chests.saveState);
    this.save.set('lessons', this.lessons.saveState);
    this.save.set('travel', this.travel.saveState);
    this.save.set('achievements', this.achievements.saveState);
    this.save.set('settings', { lessons: this.lessons.isEnabled });
    if (this.regionUnlock) {
      this.save.set('regions', this.regionUnlock.saveState);
    }
    if (this.forage) this.save.set('forage', this.forage.saveState);
    if (this.wolves) {
      const { downed, fights } = this.wolves;
      this.save.set('wolves', { downed, fights });
    }
    if (this.bonkies) this.save.set('bonkies', this.bonkies.saveState);
    this.save.set('hunts', {
      ...this.koi?.cooldowns,
      ...this.herons?.cooldowns,
      ...this.ducks?.cooldowns,
      ...this.forage?.cooldowns,
      ...this.rabbits?.cooldowns,
      ...this.deer?.cooldowns,
      ...this.wolves?.cooldowns,
      ...this.beachCritters?.cooldowns,
      ...this.bats?.cooldowns,
    });
  }

  private render(): void {
    this.gpuTimer?.begin();
    this.renderer.beginFrame();
    this.world.prepareRender(this.renderer.instance, this.camera.instance);
    this.shrineHall?.prepareRender(
      this.renderer.instance,
      this.world.scene,
      this.camera.instance,
    );
    if (!this.shrineHall) this.unseenDraws.drawNext();
    this.postFx.render(this.time.delta);
    this.gpuTimer?.end();
    this.debug?.update();
  }

  private pickUpFood(id: string): void {
    const food = FOOD.find((entry) => entry.id === id);
    if (!food) return;
    const { count, isNew } = this.inventory.add(id);
    const asked = id === YUTA_TALK.honey.id ? this.honeyAsked : null;
    this.notices.showCard({
      kicker: isNew ? 'New' : '',
      name: food.name,
      stat: `×${String(count)}`,
      text: asked
        ? `${String(Math.min(asked.count, asked.need))} of ${String(asked.need)} honeycombs for Kuma.`
        : food.text,
      art: food.icon,
    });
  }

  private setPause(): void {
    this.pause.setPauseOnBlur(this.save.get('settings').pauseOnBlur);
    this.pause.events.on('changed', this.onPauseChanged);
    this.pause.events.on('paused', () => {
      if (!this.pause.has('switcher')) this.aimControl?.cancel();
      this.scope?.close();
      this.switcher.isAvailable = false;
      this.quickEat.isAvailable = false;
      this.time.pause();
      this.soundEngine.isPaused = true;
    });
    this.pause.events.on('resumed', () => {
      this.time.resume();
      this.soundEngine.isPaused = false;
      this.input.clear();
      this.pointer.clear();
    });
  }

  private setQuality(): void {
    this.quality.events.on('changed', this.applyQuality);
    this.quality.events.on('chosen', (choice) => {
      this.analytics.track('quality_set', {
        choice,
        recommended: this.quality.guess,
      });
    });
    this.quality.events.on('settled', (tier) => {
      this.analytics.track(
        'auto_quality',
        { settled: tier, guess: this.quality.guess },
        'auto_quality',
      );
    });
    this.quality.events.on('lowered', (tier) => {
      consoleNote('quality', `Auto lowered to ${Game.qualityLabel(tier)}`);
    });
  }

  private setTitle(): void {
    this.mainLoader?.events.on('begin', this.onBegin);
    this.mainLoader?.events.on('sound', (isMuted) => {
      this.setAudio({ ...this.save.get('settings').audio, isMuted });
    });
    this.titleScreen.events.on('continue', () => {
      this.startPlay();
    });
    this.titleScreen.events.on('newGame', () => {
      this.eraseProgress();
    });
  }

  private startPlay(): void {
    this.hasPlayBegun = true;
    this.world.isClockHeld = false;
    this.hud.hidden = false;
    if (this.isEndingDue) this.playEnding();
  }

  private createArrival(boat: Boat, player: Player): Arrival {
    const arrival = new Arrival({
      boat,
      player,
      camera: this.camera,
      mapPicture: this.assets.get('unknownIslandsMap'),
    });
    arrival.events.on('ashore', () => {
      this.world.watchFrom(null);
      this.showBorders(true);
    });
    arrival.events.on('finished', this.endArrival);
    return arrival;
  }

  private readonly endArrival = (): void => {
    if (this.intro || !this.arrival?.isDone) return;
    this.arrival.destroy();
    this.arrival = null;
    this.save.set('settings', { introSeen: true });
    this.input.clear();
    this.startPlay();
  };

  private showBorders(isShown: boolean): void {
    const { borders } = this.world;
    if (borders) borders.group.visible = isShown;
  }

  private eraseProgress(): void {
    this.save.set('settings', {
      qualityPicked: false,
      introSeen: false,
      endingSeen: false,
    });
    this.save.reset();
    window.location.reload();
  }

  private setMenus(): void {
    this.toolWheel.events.on('opened', () => {
      this.pause.add('wheel');
      this.lessons.signal('wheelOpened');
    });
    this.toolWheel.events.on('closed', () => {
      this.pause.remove('wheel');
    });
    this.toolWheel.events.on('picked', (id) => {
      this.useWheelItem(id);
    });
    this.calendarRing.events.on('pressed', () => {
      this.calendarPopup.toggle();
    });
    this.eventSounds.menus({
      inventory: this.inventoryMenu.events,
      map: this.mainMap.events,
      progress: this.progressPanel.events,
      reward: this.notices.itemGet.events,
      wheel: this.toolWheel.events,
      switcher: this.switcher.events,
    });
    this.inventoryMenu.events.on('opened', () => {
      this.pause.add('menu');
    });
    this.inventoryMenu.events.on('closed', () => {
      this.pause.remove('menu');
    });
    this.inventoryMenu.events.on('dishIconReady', () => {
      this.quickEat.refreshIcon();
      this.switcher.refreshIcons();
    });
    this.inventoryMenu.events.on('jump', (target) => {
      if (target === 'map') this.openMap();
      else this.openSystemMenu();
    });
    this.inventoryMenu.events.on('calendar', () => {
      this.calendarPopup.show();
    });
    this.inventoryMenu.events.on('showOnMap', (at) => {
      if (at) this.mainMap.open(at);
      else this.openMap();
    });
    this.systemMenu.events.on('jump', (target) => {
      if (target === 'inventory') this.openInventory();
      if (target === 'map') this.openMap();
    });
    this.minimap.events.on('pressed', () => {
      this.openMap();
    });
    this.mainMap.events.on('opened', () => {
      this.lessons.signal('mapOpened');
      this.pause.add('map');
      this.hud.hidden = true;
    });
    this.mainMap.events.on('closed', () => {
      this.pause.remove('map');
      this.hud.hidden = false;
      this.resize();
      if (!this.pause.isPaused) this.render();
    });
    this.mainMap.events.on('jump', (target) => {
      if (target === 'system') this.openSystemMenu();
      else this.openInventory();
    });
    this.markers.events.on('changed', () => {
      this.save.set('markers', this.markers.saveState);
    });
    this.systemMenu.events.on('closed', () => {
      this.pause.remove('menu');
    });
    this.systemMenu.events.on('title', () => {
      this.showTitle();
    });
    this.systemMenu.events.on('rescue', () => {
      if (!this.canRescue) return;
      this.aimControl?.cancel();
      this.glider?.stow();
      this.rescue?.start();
    });
    this.systemMenu.events.on('reset', () => {
      this.eraseProgress();
    });
    this.systemMenu.events.on('audio', (audio) => {
      this.setAudio(audio);
    });
    this.systemMenu.events.on('look', (look) => {
      this.camera.look = look;
      this.save.set('settings', { look });
    });
    this.systemMenu.events.on('minimap', (minimap) => {
      this.minimapMode = minimap;
      this.save.set('settings', { minimap });
    });
    this.systemMenu.events.on('hints', (hints) => {
      this.controlHints.isEnabled = hints;
      this.save.set('settings', { hints });
    });
  }

  private openInventory(category: InventoryCategory | null = null): void {
    const { player } = this;
    if (
      !player ||
      this.systemMenu.isOpen ||
      this.inventoryMenu.isOpen ||
      this.titleScreen.isOpen ||
      this.shrineTravel?.isBusy
    )
      return;
    this.inventoryMenu.setVitals(
      player.hearts,
      PLAYER.health.max,
      player.goldHearts,
    );
    this.inventoryMenu.show(category);
    this.lessons.signal('inventoryOpened');
  }

  private openSystemMenu(): void {
    if (this.systemMenu.isOpen || this.titleScreen.isOpen || !this.player)
      return;
    this.systemMenu.show(this.saveSummary());
    this.pause.add('menu');
  }

  private saveSummary(): SaveSummary {
    const regions = this.regionUnlock;
    const { calendar } = this.world;
    return {
      keys:
        this.shrineKeys?.saveState.found.length ??
        this.save.get('shrineKeys').found.length,
      keyTotal: SHRINE_KEYS.perRegion * REGIONS.names.length,
      regionsOpen: regions?.unlocked.length ?? 0,
      regionTotal: regions?.sequence.length ?? 0,
      explored: this.exploration.percent,
      outfits: INVENTORY_OUTFITS.filter((outfit) =>
        this.loadout?.hasOutfit(outfit.id),
      ).length,
      outfitTotal: INVENTORY_OUTFITS.length,
      travelled: this.travel.saveState.total,
      season: TITLE_SCREEN.seasonNames[calendar.season],
      day: calendar.dayInSeason,
      canRescue: this.canRescue,
    };
  }

  private createRescue(player: Player): Rescue {
    const { navGrid } = this.world;
    const regionUnlock = this.regionUnlock;
    return new Rescue(player, {
      isOpen: (x, z) =>
        !navGrid ||
        !regionUnlock ||
        regionUnlock.isUnlocked(navGrid.regionAt(x, z)),
      onTip: () => {
        this.notices.showToast({
          text: FIELD_NOTICES.stuck,
          icon: 'info',
          hold: 6,
        });
      },
    });
  }

  private updateRescue(delta: number): void {
    const { rescue, player } = this;
    if (!rescue || !player || this.shrineHall) return;
    if (!rescue.update(delta)) return;
    this.camera.restore({
      ...this.camera.orientation,
      azimuth: player.facing + Math.PI,
    });
    this.camera.snap();
  }

  private setAudio(audio: AudioSave): void {
    this.save.set('settings', { audio });
    this.mixer.audio = audio;
    this.systemMenu.audioSettings = audio;
  }

  private updateAudio(timestamp: number): void {
    const delta =
      this.audioTime < 0
        ? 0
        : Math.min((timestamp - this.audioTime) / 1000, Game.AUDIO_STEP_MAX);
    this.audioTime = timestamp;
    const { mixer } = this;
    mixer.update(delta);
    if (mixer.isAway) return;
    const stage = this.musicStage();
    mixer.isWorldMuted = stage !== 'play';
    this.musicDirector.update(delta, {
      stage,
      shrine: this.shrineHall?.region ?? null,
      isThreatened: this.isInyoThreatened(),
      isWeaponOut: this.isWeaponOut,
      hour: this.world.dayNight.hour,
    });
  }

  private isInyoHunted(): boolean {
    if (this.player?.isDowned ?? false) return false;
    return (
      (this.wolves?.isHuntingInyo ?? false) ||
      (this.bonkies?.isFighting ?? false) ||
      (this.bats?.isAttacking ?? false)
    );
  }

  private isInyoThreatened(): boolean {
    return this.isInyoHunted() || this.areBeesAngry;
  }

  private get areBeesAngry(): boolean {
    return !this.shrineHall && (this.bees?.angryHives ?? 0) > 0;
  }

  private updateSound(delta: number): void {
    this.playerSounds.update(delta);
    this.horseSounds.update(delta, this.shrineHall ? null : this.horse);
    this.bearSounds.update(delta, this.shrineHall ? null : this.bear);
    this.updatePetSounds(delta);
    this.updateBreaths(delta);
    const hall = this.shrineHall;
    const hazard =
      hall && this.player
        ? hall.nearestHazard(this.player.position, this.hazardSound)
        : null;
    this.hallSounds.update(hall?.region ?? null, hazard);
    if (this.player) {
      this.wallSounds.update(
        this.shrineHall ? null : (this.world.borders?.wallNearest ?? null),
        this.player.position,
      );
    }
    this.soundEngine.update(this.camera.instance, delta);
    const { player, regionUnlock } = this;
    const { navGrid } = this.world;
    const position = player?.position ?? this.emptyFocus;
    this.ambience.update(delta, {
      isActive:
        player !== null && this.shrineHall === null && this.hasPlayBegun,
      position,
      isSealed:
        navGrid !== null &&
        (regionUnlock?.isSealed(navGrid.regionAt(position.x, position.z)) ??
          false),
      isThreatened: this.isInyoThreatened(),
    });
  }

  private updateBreaths(delta: number): void {
    if (!this.hasPlayBegun || this.shrineHall) return;
    const { animalBreaths, horse, bear, kiro } = this;
    const bodyOf = (mount: Mount | null): THREE.Object3D | null =>
      mount?.isAwake &&
      !mount.isSwimming &&
      !mount.isGalloping &&
      !mount.isDowned
        ? mount.group
        : null;
    animalBreaths.update(delta, 'horo', bodyOf(horse));
    animalBreaths.update(delta, 'kuma', bodyOf(bear));
    animalBreaths.update(
      delta,
      'kiro',
      kiro?.isOut ? (kiro.bodies[0] ?? null) : null,
    );
  }

  private updatePetSounds(delta: number): void {
    const { petSounds, mavi, reva, shio } = this;
    const isQuiet =
      !this.hasPlayBegun ||
      this.shrineHall !== null ||
      this.isInyoThreatened() ||
      (this.player?.isDowned ?? false);
    if (isQuiet) petSounds.update(delta, null, null);
    else if (mavi?.isOut)
      petSounds.update(delta, 'mavi', mavi.bodies[0] ?? null);
    else if (reva?.isOut)
      petSounds.update(delta, 'reva', reva.bodies[0] ?? null);
    else if (shio?.isOut) petSounds.update(delta, 'shio', shio.root);
    else petSounds.update(delta, null, null);
  }

  private readonly onPauseChanged = (): void => {
    const { pause, mixer } = this;
    const isAway = pause.has('hidden') || pause.has('blur');
    mixer.setAway(isAway, pause.has('hidden'));
    mixer.isMenuOpen =
      pause.has('menu') ||
      pause.has('map') ||
      pause.has('wheel') ||
      pause.has('photo');
    this.music.setAway(isAway);
    this.intro?.setAway(isAway);
  };

  private musicStage(): MusicStage {
    if (this.mainLoader) return 'loading';
    if (this.intro || this.arrival) return 'intro';
    if (this.ending) return 'credits';
    if (this.titleScreen.isOpen || !this.hasPlayBegun) return 'title';
    return 'play';
  }

  private savedSeason(): Season {
    const time = this.save.get('time');
    return time ? seasonOfDay(time.day) : 'spring';
  }

  private readonly onBegin = (): void => {
    this.mixer.unlock();
    this.loaderFade = this.mainLoader?.close() ?? null;
    this.mainLoader = null;
    this.debug?.removeLoader();
    this.pickQuality();
  };

  private playIntro(): void {
    const intro = new Intro(
      this.mixer.context,
      this.mixer.masterInput,
      this.arrival !== null,
    );
    this.intro = intro;
    intro.events.on('started', () => {
      this.pause.add('intro');
    });
    intro.events.on('arriving', () => {
      this.arrival?.setSail();
      this.showBorders(false);
      this.pause.remove('intro');
    });
    intro.events.on('fading', () => {
      this.arrival?.land();
      this.pause.remove('intro');
    });
    intro.events.on('finished', () => {
      this.intro = null;
      if (this.arrival) {
        this.endArrival();
        return;
      }
      this.save.set('settings', { introSeen: true });
      this.input.clear();
      this.showTitle();
    });
    if (this.arrival && this.player)
      this.world.watchFrom(this.player.position.clone());
    this.arrival?.rehearse(this.drawArrival);
    intro.play();
  }

  private readonly jumpToBoatScene = (): void => {
    this.intro?.jumpToArrival();
  };

  private readonly drawArrival = (): void => {
    const { boat, camera, world } = this;
    if (!boat) return;
    boat.update(0);
    const focus = this.cameraFocus();
    camera.update(0, focus, world.heightField, this.physics);
    this.viewWater(0);
    world.update(focus, camera.instance, 0);
    world.shrines?.update(focus, camera.instance, 0, world.dayNight.hour);
    this.render();
  };

  private readonly tabState = (): TabState => {
    const { player, shrineHall, world } = this;
    const stage = this.musicStage();
    const season = world.calendar.season;
    const hour = world.dayNight.hour;
    const base = {
      activity: 'walking' as TabActivity,
      place: '',
      season,
      isNight: hour >= MUSIC.nightFrom || hour < MUSIC.nightUntil,
    };
    if (document.hidden) return { ...base, stage: 'away' };
    if (stage === 'credits') return { ...base, stage: 'credits' };
    if (stage !== 'play' || !player) return { ...base, stage: 'menu' };
    if (shrineHall)
      return {
        ...base,
        stage: 'shrine',
        place: shrineName(shrineHall.region),
      };
    return {
      ...base,
      stage: 'play',
      activity: player.isInBoat
        ? 'boating'
        : player.isRiding
          ? 'riding'
          : player.isGliding
            ? 'gliding'
            : player.isSwimming
              ? 'swimming'
              : 'walking',
    };
  };

  private readonly perfDetails = (): AnalyticsProps => ({
    quality: this.quality.tier,
    auto: this.quality.choice === 'auto',
    render_scale: this.viewport.dpr,
    gpu: gpuLabel(this.quality.gpu),
    gpu_tier: gpuTier(this.quality.gpu),
    in_shrine: this.shrineHall !== null,
  });

  private endingStats(): EndingStats {
    const summary = this.saveSummary();
    return {
      shrines: `${String(summary.regionsOpen)} / ${String(summary.regionTotal)}`,
      keys: summary.keys,
      season: summary.season,
      day: summary.day,
      level: gameLevel(this.completion),
    };
  }

  private get isEndingDue(): boolean {
    return (
      (this.regionUnlock?.isComplete ?? false) &&
      !this.save.get('settings').endingSeen
    );
  }

  private isReadyToEnd(player: Player, delta: number): boolean {
    const isFree =
      this.isEndingDue &&
      this.notices.isClear &&
      !this.levelUp.isPlaying &&
      !player.isControlLocked &&
      !player.isDowned;
    this.endingWait = isFree ? this.endingWait + delta : 0;
    return this.endingWait >= ENDING.startAfter;
  }

  private readonly playEnding = (): void => {
    this.openEnding(false);
    this.pause.add('ending');
  };

  private openEnding(isCovered: boolean): void {
    if (this.ending) return;
    const ending = new Ending(this.endingStats());
    this.ending = ending;
    this.archery?.putAway();
    this.handWeapon?.putAway();
    this.input.clear();
    this.save.set('settings', { endingSeen: true });
    ending.events.on('chosen', (choice) => {
      this.ending = null;
      this.pause.remove('ending');
      this.input.clear();
      if (choice === 'title') this.showTitle();
    });
    ending.play(isCovered);
  }

  private pickQuality(): void {
    const picker = this.qualityPicker;
    if (!picker) {
      this.openGame();
      return;
    }
    this.pause.add('quality');
    picker.events.on('chosen', (tier) => {
      this.qualityPicker = null;
      this.pause.remove('quality');
      this.quality.choice = tier === this.quality.guess ? 'auto' : tier;
      this.save.set('settings', { qualityPicked: true });
      this.openGame();
    });
    picker.open();
  }

  private setQualityPicker(): void {
    if (this.save.get('settings').qualityPicked) return;
    this.qualityPicker = new QualityPicker(this.quality.guess);
  }

  private openGame(): void {
    if (this.save.get('settings').introSeen) this.showTitle();
    else this.playIntro();
  }

  private showTitle(): void {
    this.titleScreen.show({ hasSave: this.hadSave, note: this.saveNote() });
  }

  private saveNote(): TitleNote {
    const summary = this.saveSummary();
    const level = gameLevel(this.completion);
    const open = this.regionUnlock
      ? `${String(summary.regionsOpen)} of ${String(summary.regionTotal)} regions open`
      : '';
    return [
      { text: TITLE_SCREEN.place, isBold: true },
      { text: ` · ${open} · ` },
      { text: `${summary.season}, day ${String(summary.day)}` },
      { text: ` · ${String(level)}% complete` },
    ];
  }

  private readonly onStartProgress = (): void => {
    if (this.mainLoader)
      this.mainLoader.progress =
        this.assets.loadedShare(this.firstAssets) * LOADER.assetShare;
  };

  private static qualityLabel(tier: QualityTier): string {
    return (
      QUALITY_OPTIONS.find((option) => option.tier === tier)?.label ?? tier
    );
  }

  private finishLoading(): void {
    consoleSetup({
      quality: Game.qualityLabel(this.quality.tier),
      isAuto: this.quality.choice === 'auto',
      gpu: this.quality.gpu,
      pixelRatio: this.viewport.dpr,
    });
    this.analytics.track(
      'game_ready',
      {
        bootSec: performance.now() / 1000,
        quality: this.quality.tier,
        auto: this.quality.choice === 'auto',
        recommended: this.quality.guess,
        gpu: this.quality.gpu,
        cores: navigator.hardwareConcurrency,
        dpr: this.viewport.dpr,
        screen: `${String(screen.width)}x${String(screen.height)}`,
        returning: this.save.get('settings').introSeen,
        ...loadStats(),
      },
      'game_ready',
    );
    this.minimap.show(true);
    if (this.mainLoader) this.mainLoader.progress = 1;
    this.notices.loadPictures(CARD_PICTURES);
    this.loadLate(this.lateGroups()).catch(console.error);
  }

  private get firstAssets(): readonly AssetId[] {
    return [
      ...START_ASSETS,
      ...this.firstGroups.flatMap((group) => LATE_ASSETS[group]),
    ];
  }

  private findFirstGroups(): readonly LateGroup[] {
    const groups = Object.keys(LATE_ASSETS) as LateGroup[];
    if (isDebugMode()) return groups;
    const at = this.save.get('player');
    if (at === null) return [];
    const loadout = this.save.get('loadout');
    const owned = new Set<string>(loadout?.companions);
    for (const gear of loadout?.gear ?? []) owned.add(gear);
    if (loadout?.mask) owned.add('masks');
    if (owned.has('bone')) owned.add('bonkies');
    if (this.save.get('horse')?.isUnlocked) owned.add('horo');
    if (this.save.get('yuta').hasMet) owned.add('kuma');
    if (nearestVillage(at.x, at.z, VILLAGES.shownWithin)) owned.add('villages');
    return groups.filter(
      (group) => group === 'camp' || group === 'rings' || owned.has(group),
    );
  }

  private lateGroups(): readonly LateGroup[] {
    const groups = Object.keys(LATE_ASSETS) as LateGroup[];
    return groups.filter((group) => !this.firstGroups.includes(group));
  }

  private async loadLate(groups: readonly LateGroup[]): Promise<void> {
    const failed: LateGroup[] = [];
    for (const group of groups) {
      try {
        await this.assets.load(LATE_ASSETS[group]);
      } catch (error) {
        console.error(error);
        failed.push(group);
        continue;
      }
      await this.loaderFade;
      if (this.gameDestroyed) return;
      if (group === 'food') await this.inventoryMenu.warmUpFood();
      else await this.warmLate(this.addLate(group));
    }
    if (failed.length === 0) return;
    this.lateTimer = window.setTimeout(() => {
      this.loadLate(failed).catch(console.error);
    }, LATE_RETRY);
  }

  private warmLate(roots: readonly THREE.Object3D[]): Promise<void> {
    this.world.attachFog(roots);
    return this.unseenDraws.add();
  }

  private addLate(group: LateGroup): readonly THREE.Object3D[] {
    const { player, archery, regionUnlock, loadout } = this;
    if (!player || !archery || !regionUnlock || !loadout)
      throw new Error('Late models need the running game');
    switch (group) {
      case 'food':
        return [];
      case 'camp':
        return this.addCamp(player);
      case 'villages':
        return [this.world.furnishVillages(this.assets)];
      case 'stick':
        return this.addStick(player);
      case 'masks':
        return this.addMasks(player, loadout);
      case 'sword':
        return this.addSword(player);
      case 'mavi':
        return this.addMavi(player, regionUnlock, loadout);
      case 'shio':
        return this.addShio(player, loadout);
      case 'reva':
        return this.addReva(player, loadout);
      case 'rings':
        return this.addRings(player);
      case 'horo':
        return this.addHoro(player, regionUnlock, loadout);
      case 'kuma':
        return this.addKuma(player, regionUnlock, loadout);
      case 'eagles':
        return this.addEagles();
      case 'bonkies':
        return this.addBonkies(player, archery, loadout);
      default: {
        const unknown: never = group;
        throw new Error(`Unknown late group "${String(unknown)}"`);
      }
    }
  }

  private addCamp(player: Player): readonly THREE.Object3D[] {
    const camp = this.world.yutaCamp;
    if (!camp) throw new Error('The camp needs the loaded terrain');
    camp.furnish(
      this.assets.get('yutaHouseModel'),
      this.assets.get('campPropsModel'),
    );
    this.setYuta(player);
    return [camp.group];
  }

  private addStick(player: Player): readonly THREE.Object3D[] {
    const { heightField } = this.world;
    if (!heightField) throw new Error('Sticks need the loaded terrain');
    const [first, ...rest] = STICK.levels;
    const form = ({ model, wield }: StickLevel): SwordForm => ({
      model: this.assets.get(model),
      wield,
    });
    const stick = this.createHandWeapon(player, [
      form(first),
      ...rest.map(form),
    ]);
    const groundSticks = new GroundSticks({
      scene: this.world.scene,
      heightField,
      model: this.assets.get(first.model).scene,
      snowLift: this.snowLift,
    });
    this.stick = stick;
    this.groundSticks = groundSticks;
    this.stickAir = new StickAir(this.world.scene);
    this.stickGuide = new StickGuide({
      scene: this.world.scene,
      camera: this.camera.instance,
      player,
      lessons: this.lessons,
      sticks: groundSticks,
      isArmed: () => (this.loadout?.weapon ?? null) !== null,
      isRegionOpen: (region) => this.regionUnlock?.isUnlocked(region) ?? false,
    });
    this.glints?.add({
      source: groundSticks,
      radius: STICK.ground.glintRadius,
    });
    this.settleWeapons();
    return [...stick.models, groundSticks.group, this.stickAir.mesh];
  }

  private addMasks(
    player: Player,
    loadout: Loadout,
  ): readonly THREE.Object3D[] {
    const { heightField } = this.world;
    if (!heightField) throw new Error('Masks need the loaded terrain');
    const masks = new GroundMasks({
      scene: this.world.scene,
      heightField,
      model: this.assets.get('masksModel'),
      snowLift: this.snowLift,
    });
    const worn = new PlayerMask(player, masks.shapes);
    this.groundMasks = masks;
    this.playerMask = worn;
    masks.hide(loadout.masks);
    if (this.shrineHall)
      masks.enterHall(this.shrineHall.region, this.shrineHall.group);
    worn.wear(loadout.mask);
    loadout.events.on('masked', (id) => {
      worn.wear(id);
    });
    this.glints?.add({ source: masks, radius: MASKS.glintRadius });
    return [masks.group, worn.mesh];
  }

  private addSword(player: Player): readonly THREE.Object3D[] {
    this.sword = this.createHandWeapon(player, [
      { model: this.assets.get('swordModel'), wield: SWORD.wield },
    ]);
    this.swordSlash = new SwordSlash(this.world.scene);
    return [...this.sword.models, this.swordSlash.group];
  }

  private addBonkies(
    player: Player,
    archery: Archery,
    loadout: Loadout,
  ): readonly THREE.Object3D[] {
    const { assets, world, save } = this;
    const { heightField, navGrid, scene } = world;
    if (!heightField || !navGrid)
      throw new Error('Bonkies need the loaded terrain');
    const weapon = assets.get('boneWeaponModel');
    this.bone = this.createHandWeapon(player, [
      { model: weapon, wield: BONE.wield },
    ]);
    this.settleWeapons();
    if (!BONKIES.isOn) return this.bone.models;
    const bonkies = new Bonkies({
      scene,
      heightField,
      navGrid,
      target: player,
      shield: () => this.mount?.shield ?? null,
      sound: this.soundEngine,
      viewYaw: () => this.camera.yaw,
      model: assets.get('bonkieModel'),
      weapon,
      clods: assets.get('bonkieClods'),
      gameHours: () => world.dayNight.gameHours,
      mayRise: () => this.mayBonkiesRise,
      hasBone: () => loadout.gear.has('bone'),
      snowLift: this.snowLift,
      save: save.get('bonkies'),
    });
    bonkies.events.on('changed', () => {
      save.set('bonkies', bonkies.saveState);
    });
    bonkies.events.on('cleared', ({ chest }) => {
      const { chests } = this;
      if (!chests || chests.isUnsealed(chest) || chests.isOpened(chest)) return;
      this.unsealChest(chest, FIELD_NOTICES.bonkiesBeaten);
    });
    archery.addHuntable(bonkies);
    this.glints?.add({
      source: bonkies.weapons,
      radius: BONE.ground.glintRadius,
    });
    this.soundEngine.preload('bonkies', true).catch(console.error);
    this.pulledFoe.setBonkies(bonkies);
    this.bonkies = bonkies;
    return [...this.bone.models, ...bonkies.roots];
  }

  private get mayBonkiesRise(): boolean {
    const { ringTrial, player } = this;
    const isOnTrial =
      (ringTrial?.isRunning === true && !ringTrial.isDone) ||
      this.hurdleTrial?.isActive === true;
    return !isOnTrial && !this.shrineTravel?.isBusy && !player?.isGliding;
  }

  private createSwordControl(): SwordControl {
    const control = new SwordControl(
      this.pointer,
      () =>
        this.hasPlayBegun &&
        this.handWeapon?.isOut === true &&
        !this.pause.isPaused &&
        !this.calendarPopup.isOpen &&
        !this.progressPanel.isOpen,
    );
    control.events.on('escaped', () => {
      this.putWeaponAway();
      this.isWeaponWaiting = false;
    });
    return control;
  }

  private createHandWeapon(player: Player, forms: SwordSetup['forms']): Sword {
    const weapon = new Sword({
      player,
      isHeld: () => this.input.isHeld('weapon') || this.swordControl.isHeld,
      forms,
      clips: this.assets.get('swordClips').animations,
      findFoe: this.findSwordFoe,
    });
    weapon.events.on('struck', this.onSwordStruck);
    weapon.events.on('swung', this.onSwordSwung);
    weapon.events.on('spinDenied', () => {
      this.warnMissing(FIELD_NOTICES.spinTired);
    });
    weapon.events.on('interrupted', () => {
      this.isWeaponWaiting = true;
    });
    this.eventSounds.handWeapon(weapon.events);
    for (const model of weapon.models) this.world.water?.reflection.tag(model);
    return weapon;
  }

  private readonly findSwordFoe = (look: FoeLook): SwordFoe | null => {
    const wolf = this.wolves?.foeFor(look, SWORD.aim) ?? null;
    const bonkie = this.bonkies?.foeFor(look, SWORD.aim) ?? null;
    if (bonkie && !isFoeNearer(look, wolf, bonkie))
      return { spot: bonkie, isFlier: false, isChased: true };
    if (wolf)
      return {
        spot: wolf,
        isFlier: false,
        get isChased(): boolean {
          return !wolf.isCountering;
        },
      };
    if (!this.player) return null;
    const { position } = this.player;
    const { flierWithin, keep } = SWORD.aim;
    const spots = [
      this.bats?.foeFor(position, flierWithin, keep, look.last),
      this.bees?.foeFor(position, flierWithin, keep, look.last),
    ];
    let nearest: THREE.Vector3 | null = null;
    for (const spot of spots) {
      if (!spot) continue;
      if (!nearest || spot.distanceTo(position) < nearest.distanceTo(position))
        nearest = spot;
    }
    return nearest && { spot: nearest, isFlier: true, isChased: false };
  };

  private readonly findMountFoe = (
    look: FoeLook,
    aim: FoeAim,
  ): FoeSpot | null => {
    const wolf = this.wolves?.foeFor(look, aim) ?? null;
    const bonkie = this.bonkies?.foeFor(look, aim) ?? null;
    return bonkie && !isFoeNearer(look, wolf, bonkie) ? bonkie : wolf;
  };

  private readonly onSwordSwung = ({ clip }: SwordSwung): void => {
    this.lessons.signal('weaponSwung');
    this.wolves?.dodgeSwing();
    if (clip === 'cut3') this.lessons.signal('comboDone');
    if (clip === 'spin') this.lessons.signal('spun');
  };

  private readonly onSwordStruck = (blow: SwordBlow): void => {
    this.wolves?.strike(blow);
    this.bonkies?.strike(blow);
    const isBeeCut = this.bees?.slash(blow) ?? false;
    const isBatCut = this.bats?.slash(blow) ?? false;
    if ((isBeeCut || isBatCut) && this.heardCut !== blow.id) {
      this.heardCut = blow.id;
      const { x, y, z } = blow;
      this.soundEngine.play(blow.sound, { position: { x, y, z } });
    }
    const isFleshCut =
      (this.deer?.slash(blow, this.maulPoint) ?? false) ||
      (this.herons?.slash(blow, this.maulPoint) ?? false) ||
      (this.ducks?.slash(blow, this.maulPoint) ?? false);
    if (isFleshCut) this.sprayCut(blow.yaw, blow.sound);
  };

  private sprayCut(yaw: number, sound: SoundName): void {
    const { x, y, z } = this.maulPoint;
    this.soundEngine.play(sound, { position: { x, y, z } });
    this.blood?.spray.spawn(
      this.maulPoint,
      this.maulWay.set(Math.sin(yaw), 0, Math.cos(yaw)),
    );
  }

  private addMavi(
    player: Player,
    regionUnlock: RegionUnlock,
    loadout: Loadout,
  ): readonly THREE.Object3D[] {
    if (!this.forage) throw new Error('Mavi needs the forage');
    const mavi = this.createMavi(player, this.forage, regionUnlock);
    this.mavi = mavi;
    this.eventSounds.mavi(mavi.events);
    mavi.events.on('flapped', (at) => {
      if (this.hasPlayBegun) this.petSounds.flap('mavi', at);
    });
    this.sendOut(loadout);
    return [mavi.root];
  }

  private addEagles(): readonly THREE.Object3D[] {
    const { heightField, scene, shrines } = this.world;
    if (!heightField || !shrines)
      throw new Error('The eagles need the terrain and the shrines');
    const eagles = new Eagles({
      scene,
      model: this.assets.get('eagleModel'),
      textures: {
        vayu: null,
        sora: this.assets.get('soraTexture'),
        kage: this.assets.get('kageTexture'),
      },
      heightField,
      shrines: shrines.positions,
    });
    this.eagles = eagles;
    this.eventSounds.eagles(eagles.events);
    return [eagles.root];
  }

  private addShio(player: Player, loadout: Loadout): readonly THREE.Object3D[] {
    if (!this.koi) throw new Error('Shio needs the koi');
    const shio = this.createShio(player, this.koi);
    this.shio = shio;
    this.eventSounds.shio(shio.events);
    this.world.water?.waterline.attach(shio.root);
    this.sendOut(loadout);
    return [shio.root];
  }

  private addReva(player: Player, loadout: Loadout): readonly THREE.Object3D[] {
    if (!this.bats) throw new Error('Reva needs the bats');
    const reva = this.createReva(player, this.bats);
    this.reva = reva;
    this.eventSounds.reva(reva.events);
    reva.events.on('flapped', (at) => {
      if (this.hasPlayBegun) this.petSounds.flap('reva', at);
    });
    this.linkRevaNotices(reva);
    this.sendOut(loadout);
    return [reva.root];
  }

  private addRings(player: Player): readonly THREE.Object3D[] {
    const trial = this.createRingTrial(player);
    this.ringTrial = trial;
    if (this.chests?.isUnsealed(RING_TRIAL.chest)) trial.markDone();
    this.eventSounds.ringTrial(trial.events);
    return [];
  }

  private addHoro(
    player: Player,
    regionUnlock: RegionUnlock,
    loadout: Loadout,
  ): readonly THREE.Object3D[] {
    player.learnRiding(this.assets.get('inyoRideClips').animations);
    const horse = this.createHorse(player, regionUnlock);
    this.horse = horse;
    this.linkMount(horse, HORSE);
    const trial = this.createHurdleTrial(player, horse);
    this.hurdleTrial = trial;
    trial.isDone = this.chests?.isUnsealed(HURDLE_TRIAL.chest) ?? false;
    trial.best = this.save.get('hurdles').best;
    this.eventSounds.hurdleTrial(trial.events);
    this.sendOut(loadout);
    return [horse.group];
  }

  private addKuma(
    player: Player,
    regionUnlock: RegionUnlock,
    loadout: Loadout,
  ): readonly THREE.Object3D[] {
    player.learnRiding(this.assets.get('inyoRideClips').animations);
    const bear = this.createBear(player, regionUnlock);
    this.bear = bear;
    this.bearEyes.attach(bear.group);
    this.linkMount(bear, BEAR);
    this.sendOut(loadout);
    return [bear.group];
  }

  private linkMount(mount: Mount, config: MountConfig): void {
    this.world.water?.reflection.tag(mount.group);
    this.world.water?.waterline.attach(mount.group);
    this.mountTracks.push(this.createMountTracks(mount, config));
  }

  private setAssets(): void {
    this.assets.events.on('progress', this.onStartProgress);
    const outfit = this.save.get('loadout')?.outfit ?? 'sunny';
    const outfitAsset = this.outfitAsset(outfit);
    Promise.all([
      this.assets.load(this.firstAssets),
      this.assets.load(outfitAsset ? [outfitAsset] : []),
      this.physics.load(),
    ])
      .then(() => {
        if (this.gameDestroyed) return;
        this.assets.events.off('progress', this.onStartProgress);
        const isFreshGame = this.save.get('player') === null;
        this.world.load(this.assets, this.physics, this.quality.foliage);
        this.world.setFoliage(this.quality.foliage);
        this.world.scene.add(this.physics.group);
        this.regionUnlock = this.createRegionUnlock();
        this.shrineKeys = this.createShrineKeys();
        this.player = this.createPlayer(this.regionUnlock);
        this.player.dissolve.resize(this.viewport.height, this.viewport.dpr);
        this.handTorch = this.createTorch(this.player);
        this.scope = this.createScope(this.player);
        this.shrineTravel = new ShrineTravel(this.player);
        this.playerBurn = this.createPlayerBurn(this.player);
        this.hazardRecovery = new HazardRecovery(this.player, this.playerBurn);
        this.rescue = this.createRescue(this.player);
        this.archery = this.createArchery(this.player);
        this.aimControl = new AimControl(
          this.input,
          this.pointer,
          this.archery,
        );
        this.boat = this.createBoat(this.player, this.regionUnlock);
        this.world.water?.reflection.tag(this.boat.group);
        const isStoryDue = !this.save.get('settings').introSeen;
        if (isFreshGame && isStoryDue && !this.testShrine)
          this.arrival = this.createArrival(this.boat, this.player);
        this.glider = this.createGlider(this.player);
        this.springPads = this.createSpringPads(this.player);
        this.bees = this.createBees(this.player, this.archery);
        this.koi = this.createKoi(this.archery);
        this.forage = this.createForage(this.player, this.archery);
        this.blood = this.createBlood(this.archery);
        this.herons = this.createHerons(this.archery, this.blood);
        this.ducks = this.createDucks(this.archery, this.blood);
        this.landingDust = this.createLandingDust(this.player);
        this.playerSplashes = this.createPlayerSplashes(this.player);
        this.poolSplashes = this.createPoolSplashes(this.player);
        this.rabbits = this.createRabbits(this.archery, this.blood);
        this.deer = this.createDeer(this.archery, this.blood);
        this.wolves = this.createWolves(
          this.player,
          this.archery,
          this.blood,
          this.rabbits,
        );
        this.beachCritters = this.createBeachCritters(this.archery);
        this.kiro = this.createKiro(
          this.player,
          this.archery,
          this.wolves,
          this.rabbits,
          this.deer,
          this.beachCritters,
        );
        this.bats = this.createBats(this.player, this.archery);
        this.linkBones(this.player, this.kiro);
        this.linkSpires(this.player);
        this.createBorders(this.archery, this.regionUnlock);
        this.linkShrines(this.regionUnlock);
        if (this.world.shrines)
          this.objectiveTracker = new ObjectiveTracker(
            this.regionUnlock,
            this.world.shrines,
            this.shrineKeys,
            this.save.get('objective').pinnedKey,
            this.needsBow,
          );
        this.loadout = this.createLoadout(this.archery, this.kiro);
        this.dressInyo(this.player, this.loadout);
        this.chests = this.createChests();
        this.archery.setChests(this.chests);
        this.restoreRewards(this.chests, this.loadout);
        for (const milestone of this.travel.passed())
          this.grantMilestone(milestone);
        if (this.regionUnlock.isComplete)
          this.loadout.earnOutfit(ACHIEVEMENTS.finale.outfit);
        this.linkLessons(this.player, this.archery, this.kiro);
        this.linkKiroNotices(this.kiro);
        this.nameSubjects(this.scope);
        this.linkSounds();
        this.linkBuffs(this.player);
        if (isFreshGame)
          this.lessons.offer('firstSteps', LESSONS.firstStepsDelay);
        this.glints = new PickupGlints(this.archery.effects, [
          { source: this.rabbits, radius: PICKUP_GLINT.radius },
          { source: this.koi, radius: PICKUP_GLINT.radius },
          { source: this.herons, radius: PICKUP_GLINT.radius },
          { source: this.ducks, radius: PICKUP_GLINT.radius },
          { source: this.beachCritters, radius: PICKUP_GLINT.radius },
          { source: this.wolves, radius: PICKUP_GLINT.radius },
          { source: this.forage, radius: FORAGE.glintRadius },
        ]);
        this.world.water?.reflection.tag(this.player.root);
        this.world.poolWater?.waterline.attach(this.player.root);
        const roots = this.firstGroups.flatMap((group) => this.addLate(group));
        this.world.attachFog([
          ...roots,
          ...this.rabbits.bodies,
          ...this.deer.bodies,
          ...this.wolves.bodies,
          ...this.kiro.bodies,
          ...this.beachCritters.kinds.flatMap((kind) => kind.bodies),
          ...this.bats.bodies,
          ...this.herons.bodies,
          ...this.ducks.bodies,
          this.chests.group,
        ]);
        if (this.world.sky) this.postFx.attachSun(this.world.sky.sun);
        this.addPlayerDebug();
        this.openShrineFromUrl();
        return this.finishSteps(this.player);
      })
      .then(() => {
        this.finishLoading();
      })
      .catch(console.error);
  }

  private async finishSteps(player: Player): Promise<void> {
    const steps = new LoadingSteps((progress) => {
      if (this.mainLoader) this.mainLoader.progress = progress;
    });
    steps.report('shaders', 0);
    this.setQualityPicker();
    await Promise.all([
      this.warmUp((share) => {
        steps.report('shaders', share);
      }).then(() => {
        steps.report('draw', 1);
      }),
      this.loadMaps(player).then(() => {
        steps.report('maps', 1);
      }),
      this.inventoryMenu
        .bakeOutfits((share) => {
          steps.report('outfits', share);
        })
        .then(() => {
          steps.report('outfits', 1);
        }),
      this.inventoryMenu.warmUpFood().then(() => {
        steps.report('food', 1);
      }),
    ]);
  }

  private openShrineFromUrl(): void {
    if (!HAS_DEBUG) return;
    const { player, testShrine } = this;
    const { shrines, heightField } = this.world;
    if (!testShrine || !player || !shrines || !heightField) return;
    standByShrine(player, testShrine, shrines.positions, heightField);
    this.travelToShrine(testShrine);
  }

  private travelToShrine(name: ShrineHallName, onOpen?: () => void): void {
    const travel = this.shrineTravel;
    const site = SHRINES.sites[SHRINE_HALLS[name].region];
    if (!travel || this.shrineHall) return;
    this.shrinePrompt.show(null);
    this.itemTag.hide();
    this.petCall.show(null);
    this.ridePrompt.show(null, 'ride');
    if (SHRINE_HALLS[name].needsBow) this.equipWeapon('bow');
    this.pauseWeapon();
    travel
      .enter(site.color, async () => {
        const loader = new ShrineLoader(name);
        this.shrineLoader = loader;
        try {
          await loader.shown;
          await this.openShrine(name, (share) => {
            loader.progress = share * LOADER.assetShare;
          });
          onOpen?.();
          const built = LOADER.assetShare + LOADER.buildShare;
          loader.progress = built;
          await this.warmUpHall((share) => {
            loader.progress = built + share * (1 - built);
          });
        } finally {
          this.endRehearsals();
          await loader.close();
          this.shrineLoader = null;
        }
      })
      .catch(console.error);
  }

  private viewWater(delta: number): void {
    const { water, heightField } = this.world;
    if (!water || !heightField) return;
    const eye = this.camera.instance.position;
    const floor = this.shrineHall
      ? Number.POSITIVE_INFINITY
      : heightField.getHeight(eye.x, eye.z);
    water.viewFrom(eye, floor, delta);
  }

  private restartOnWake(hall: ShrineHall): void {
    const isDowned = this.player?.isDowned ?? false;
    if (this.wasDowned && !isDowned) hall.trial?.restart();
    this.wasDowned = isDowned;
  }

  private createPlayerBurn(player: Player): PlayerBurn {
    const { wildFire } = this.world;
    if (!wildFire) throw new Error('Burning needs the loaded world');
    this.wildFireSound = new FireSound(
      this.soundEngine,
      wildFire.center,
      FIRE.sound,
    );
    player.events.on('respawned', () => {
      this.playerBurn?.putOut();
    });
    this.animalFires = new AnimalFires(wildFire.flames);
    wildFire.things.events.on('burnt', ({ village, id }) => {
      const { burnt } = this.save.get('villages');
      this.save.set('villages', {
        burnt: { ...burnt, [village]: [...burnt[village], id] },
      });
    });
    this.world.villages?.events.on('mended', () => {
      wildFire.things.putOut();
      this.save.set('villages', { burnt: SAVE_DEFAULTS.villages.burnt });
    });
    return new PlayerBurn(player, wildFire.flames);
  }

  private readonly scareNear = ({ point, kind }: ArrowBrush): void => {
    if (this.shrineHall) return;
    const { x, z } = point;
    const { deer, herons, ducks, rabbits, critters, koi } = SCARE.wild;
    this.deer?.scare(x, z, deer[kind]);
    this.herons?.scare(point, herons[kind]);
    this.ducks?.scare(point, ducks[kind]);
    this.rabbits?.scare(x, z, rabbits[kind]);
    this.beachCritters?.scare(x, z, critters[kind]);
    this.koi?.scare(x, z, koi[kind]);
    for (const one of [
      this.horse,
      this.bear,
      this.kiro,
      this.shio,
      this.yutaVisit,
    ])
      one?.startle(point, kind);
  };

  private scareAnimals(point: THREE.Vector3, radius: number): void {
    const { x, z } = point;
    this.rabbits?.scare(x, z, radius);
    this.deer?.scare(x, z, radius);
    this.herons?.scare(point, radius);
    this.ducks?.scare(point, radius);
    this.beachCritters?.scare(x, z, radius);
  }

  private updateFire(delta: number): void {
    const { player } = this;
    const { wildFire, windLines, wind, sky } = this.world;
    if (!player || !wildFire) return;
    const sunHeight = sky?.sun.direction.y ?? 1;
    const air = {
      wind,
      wetness: windLines?.wetness ?? 0,
      isSnowy: this.world.seasons.season === 'winter',
      daylight: THREE.MathUtils.smoothstep(sunHeight, -0.1, 0.25),
    };
    const isOutside = this.shrineHall === null;
    if (isOutside) wildFire.update(delta, player.position, air);
    if (isOutside && wildFire.isBurning) {
      this.scareAnimals(wildFire.center, SCARE.fire);
      this.animalFires?.catchFrom((feet) => wildFire.isInFire(feet));
    }
    if (isOutside)
      this.animalFires?.update(delta, air.wetness > FIRE.ground.wetFrom);
    else this.animalFires?.putOut();
    this.playerBurn?.update(
      delta,
      isOutside && wildFire.isInFire(player.position),
      isOutside && air.wetness > FIRE.ground.wetFrom,
    );
    this.wildFireSound?.update(
      player.position,
      isOutside && wildFire.isBurning,
    );
    wildFire.draw(delta, air);
  }

  private updateHazard(hall: ShrineHall, delta: number): void {
    const player = this.player;
    if (!player || !this.hazardRecovery) return;
    const isRecovered = this.hazardRecovery.update(delta, hall, this.hallColor);
    if (this.hazardRecovery.isBusy || player.isDowned) this.glider?.stow();
    if (!isRecovered) return;
    this.camera.restore({
      ...this.camera.orientation,
      azimuth: player.facing + Math.PI,
    });
    this.camera.snap();
  }

  private leaveShrine(): void {
    const travel = this.shrineTravel;
    const site = this.hallLayout && SHRINES.sites[this.hallLayout.region];
    if (!travel || !site || !this.shrineHall) return;
    this.shrinePrompt.show(null);
    this.ridePrompt.show(null, 'ride');
    this.pauseWeapon();
    this.glider?.stow();
    this.checkSkippedClaim();
    travel
      .leave(site.color, () => {
        this.closeShrineHall(travel.returnPoint, travel.returnYaw + Math.PI);
        if (this.isEndingDue) this.openEnding(true);
        return Promise.resolve();
      })
      .then(() => {
        if (this.ending) this.pause.add('ending');
      })
      .catch(console.error);
  }

  private checkSkippedClaim(): void {
    const unlock = this.regionUnlock;
    const region = this.hallLayout?.region ?? null;
    if (
      !unlock ||
      unlock.isComplete ||
      region !== unlock.frontier ||
      this.shrineHall?.reward.state !== 'active'
    )
      return;
    const step = unlock.skipClaim();
    this.save.set('regions', unlock.saveState);
    if (step === 'toast') this.remindClaim();
  }

  private remindClaim(): void {
    const next = this.regionUnlock?.next ?? null;
    const text =
      next === null
        ? REGION_NAG.last
        : REGION_NAG.waiting.replace('{region}', REGIONS.titles[next] ?? '');
    this.notices.showToast({
      text,
      kind: 'warn',
      icon: 'map',
      hold: REGION_NAG.hold,
    });
  }

  private closeShrineHall(point: THREE.Vector3 | null, yaw: number): void {
    this.releaseWindTrial();
    this.mazeTrial = null;
    this.hallIntro = null;
    this.groundMasks?.leaveHall();
    this.shrineHall?.destroy();
    this.shrineHall = null;
    this.hallLayout = null;
    this.world.setIndoors(null);
    this.postFx.isIndoors = false;
    this.world.water?.waterline.leaveHall();
    this.world.poolWater?.leaveHall();
    this.archery?.setWaterLevel(WATER.level);
    if (!this.player || !point) return;
    this.player.isIndoors = false;
    this.player.isHeldStill = false;
    this.player.setHallSpawn(null);
    this.player.teleport(point, yaw);
    this.camera.restore({ ...this.camera.orientation, azimuth: yaw });
    this.camera.snap();
  }

  private async warmUpHall(onProgress: (share: number) => void): Promise<void> {
    const { shrineHall } = this;
    if (!shrineHall) return;
    await new ShrineWarmUp({
      renderer: this.renderer.instance,
      scene: this.world.scene,
      camera: this.camera.instance,
      hall: shrineHall,
      guests: this.shrineGuests(),
      onProgress,
      isStopped: () => this.gameDestroyed,
    }).run();
  }

  private shrineGuests(): readonly THREE.Object3D[] {
    return [
      ...(this.player ? [this.player.root] : []),
      ...(this.archery?.gear ?? []),
    ];
  }

  private hallAssets(name: ShrineHallName): readonly AssetId[] {
    const layout = SHRINE_HALLS[name];
    return [
      ...SHRINE_HALL_ASSETS,
      layout.model,
      layout.lightmap,
      ...(layout.shafts ? [layout.shafts.model] : []),
      ...(layout.fluid === 'water' ? (['shrinePoolModel'] as const) : []),
      ...(layout.isOvergrown ? (['villageIvy', 'villageWorn'] as const) : []),
      ...(layout.fluid === 'lava' ? (['shrineLavaSplashModel'] as const) : []),
      ...(this.trialFor(name)?.assets ?? []),
    ];
  }

  private preloadNearShrine(player: Player): void {
    const { shrines } = this.world;
    if (!shrines) return;
    for (const name of Game.HALL_NAMES) {
      if (this.preloadedHalls.has(name)) continue;
      const { region } = SHRINE_HALLS[name];
      if (this.regionUnlock?.isSealed(region)) continue;
      if (this.shrineKeys && !this.shrineKeys.hasAll(region)) continue;
      const x = shrines.positions[region * 2] ?? 0;
      const z = shrines.positions[region * 2 + 1] ?? 0;
      const distance = Math.hypot(player.position.x - x, player.position.z - z);
      if (distance > SHRINES.preloadWithin) continue;
      this.preloadedHalls.add(name);
      this.rehearseHall(name).catch(console.error);
      this.preloadHallSounds();
    }
  }

  private preloadHallSounds(): void {
    this.soundEngine.preload('shrine', true).catch(console.error);
  }

  private async buildHall(
    name: ShrineHallName,
    scene: THREE.Scene,
    physics: Physics,
    trial: ShrineTrialSource['create'] | null,
    isStopped: () => boolean,
  ): Promise<ShrineHall | null> {
    const layout = SHRINE_HALLS[name];
    const props = {
      terminal: this.assets.get('shrineTerminalModel'),
      reward_sanctum: this.assets.get('shrineRewardSanctumModel'),
      exit_portal: this.assets.get('shrineExitPortalModel'),
      brazier: this.assets.get('shrineBrazierModel'),
      fire_stand: this.assets.get('shrineFireStandModel'),
      lantern: this.assets.get('shrineLanternModel'),
    };
    const shapes = await placeShapes(
      [this.assets.get(layout.model), ...Object.values(props)],
      isStopped,
    );
    if (isStopped()) return null;
    return new ShrineHall({
      scene,
      physics,
      layout,
      hall: this.assets.get(layout.model),
      props,
      shapes,
      textures: {
        slabAlbedo: this.assets.get('shrineSlabAlbedo'),
        slabNormal: this.assets.get('shrineSlabNormal'),
        wallAlbedo: this.assets.get('shrineWallAlbedo'),
        trimAlbedo: this.assets.get('shrineTrimAlbedo'),
        trimEmissive: this.assets.get('shrineTrimEmissive'),
        reliefAlbedo: this.assets.get('shrineReliefAlbedo'),
        reliefNormal: this.assets.get('shrineReliefNormal'),
        runnerAlbedo: this.assets.get('shrineRunnerAlbedo'),
        runnerNormal: this.assets.get('shrineRunnerNormal'),
        lightmap: this.assets.get(layout.lightmap),
      },
      pool:
        layout.fluid === 'water' ? this.assets.get('shrinePoolModel') : null,
      lavaSplash:
        layout.fluid === 'lava'
          ? this.assets.get('shrineLavaSplashModel')
          : null,
      lightShafts: layout.shafts ? this.assets.get(layout.shafts.model) : null,
      rewardScreens: {
        locked: this.assets.get('rewardScreenLocked'),
        active: this.assets.get('rewardScreenActive'),
        done: this.assets.get('rewardScreenDone'),
        complete: this.assets.get('rewardScreenComplete'),
        spent: this.assets.get('rewardScreenSpent'),
      },
      noise: this.assets.get('perlinNoise'),
      theme: SHRINE_THEMES[name],
      greens: layout.isOvergrown
        ? {
            ivy: this.assets.get('villageIvy'),
            mould: this.assets.get('villageWorn'),
          }
        : null,
      trial,
    });
  }

  private async rehearseHall(name: ShrineHallName): Promise<void> {
    await this.assets.load(this.hallAssets(name));
    const isStopped = (): boolean =>
      this.gameDestroyed || this.isOpeningShrine || this.shrineHall !== null;
    if (isStopped()) return;
    const trial = this.trialFor(name)?.rehearse ?? null;
    const rehearsal = new ShrineRehearsal({
      renderer: this.renderer.instance,
      world: this.world.scene,
      camera: this.camera.instance,
      createHall: (stage, isOver) =>
        this.buildHall(name, stage, new Physics(), trial, isOver),
      guests: this.shrineGuests(),
      prepare: (hall) => {
        this.world.attachFog([hall.group]);
        hall.pretendReflection();
      },
      isStopped,
    });
    this.rehearsals.set(name, rehearsal);
    await rehearsal.run();
  }

  private endRehearsals(): void {
    for (const [name, rehearsal] of this.rehearsals) {
      rehearsal.destroy();
      if (SHRINE_HALLS[name] !== this.hallLayout)
        this.preloadedHalls.delete(name);
    }
    this.rehearsals.clear();
  }

  private async openShrine(
    name: ShrineHallName,
    onProgress: (share: number) => void,
  ): Promise<void> {
    if (!this.player || this.shrineHall || this.isOpeningShrine) return;
    const layout = SHRINE_HALLS[name];
    const theme = SHRINE_THEMES[name];
    this.hallColor = theme.accent;
    const trial = this.trialFor(name);
    const ids = this.hallAssets(name);
    const onAsset = (): void => {
      onProgress(this.assets.loadedShare(ids));
    };
    this.isOpeningShrine = true;
    this.preloadHallSounds();
    this.assets.events.on('progress', onAsset);
    try {
      onAsset();
      await this.assets.load(ids);
    } finally {
      this.assets.events.off('progress', onAsset);
      this.isOpeningShrine = false;
    }
    if (this.gameDestroyed) return;
    this.shrinePrompt.show(null);
    this.ridePrompt.show(null, 'ride');
    const isStopped = (): boolean => this.gameDestroyed;
    const hall = await this.buildHall(
      name,
      this.world.scene,
      this.physics,
      trial?.create ?? null,
      isStopped,
    );
    if (!hall) return;
    await nextFrame();
    if (isStopped()) {
      hall.destroy();
      return;
    }
    hall.setSolid();
    await nextFrame();
    if (isStopped()) {
      hall.destroy();
      return;
    }
    this.shrineHall = hall;
    this.hallLayout = layout;
    if (this.regionUnlock?.isWoken(layout.region)) this.shrineHall.wake();
    this.linkTrial(name);
    this.groundMasks?.enterHall(this.shrineHall.region, this.shrineHall.group);
    this.world.attachFog([this.shrineHall.group]);
    this.world.setIndoors({ ...SHRINE_HALL.haze, color: theme.haze });
    this.postFx.isIndoors = true;
    this.shrineHall.blankReflection(this.renderer.instance);
    const level = this.shrineHall.waterLevel ?? Waterline.DRY_LEVEL;
    this.world.water?.waterline.enterHall(level);
    this.enterHallPool(name, this.shrineHall);
    this.archery?.setWaterLevel(level);
    const entry = new THREE.Vector3();
    const yaw = this.shrineHall.marker('entry', entry);
    this.player.isIndoors = true;
    this.player.teleport(entry, yaw);
    this.player.setHallSpawn(entry, yaw);
    this.hazardRecovery?.start(entry, yaw);
    this.camera.restore({ ...this.camera.orientation, azimuth: yaw + Math.PI });
    this.camera.snap();
  }

  private enterHallPool(name: ShrineHallName, hall: ShrineHall): void {
    const { poolWater } = this.world;
    if (!poolWater) return;
    poolWater.enterHall(name, hall.waterLevel);
    poolWater.waterline.level = hall.waterLevel ?? Waterline.DRY_LEVEL;
    hall.keepOffPool(poolWater.foam.group);
  }

  private createPath(host: ShrineTrialHost): PathTrial {
    return new PathTrial(host, {
      geometry: firstGeometry(this.assets.get('trialTileModel')),
      marble: this.assets.get('trialTileMarble'),
      normal: this.assets.get('trialTileNormal'),
      surface: this.assets.get('trialTileSurface'),
      lamp: firstGeometry(this.assets.get('trialGridLampModel')),
    });
  }

  private createMaze(host: ShrineTrialHost): MazeTrial {
    return new MazeTrial(host, {
      pieces: this.assets.get('greenMazePiecesModel'),
      lightmap: this.assets.get('greenMazeLightmap'),
      screens: {
        ready: this.assets.get('mazeScreenReady'),
        solved: this.assets.get('mazeScreenSolved'),
      },
    });
  }

  private trialFor(name: ShrineHallName): ShrineTrialSource | null {
    switch (name) {
      case 'blue':
        return {
          assets: PATH_TRIAL_ASSETS,
          create: (host) => this.createPath(host),
          rehearse: (host) => this.createPath(host),
        };
      case 'red':
        return {
          assets: [],
          create: this.openWindTrial,
          rehearse: (host) =>
            new WindTrial(host, this.assets.get('arrowModel')),
        };
      case 'green':
        return {
          assets: MAZE_TRIAL_ASSETS,
          create: (host) => {
            this.mazeTrial = this.createMaze(host);
            return this.mazeTrial;
          },
          rehearse: (host) => this.createMaze(host),
        };
    }
  }

  private readonly openWindTrial = (host: ShrineTrialHost): WindTrial => {
    const trial = new WindTrial(host, this.assets.get('arrowModel'));
    this.windTrial = trial;
    const archery = this.archery;
    if (archery) {
      archery.addHuntable(trial.target);
      archery.fireGate = (): boolean => trial.canFire();
      archery.aimPlane = (origin, direction): number =>
        trial.target.aimDistance(origin, direction);
      archery.events.on('fired', this.windShotFired);
      archery.events.on('impact', this.windShotMissed);
    }
    return trial;
  };

  private readonly windShotFired = (): void => {
    this.windTrial?.fired();
  };

  private readonly windShotMissed = (): void => {
    this.windTrial?.missed();
  };

  private updateWindTrial(): void {
    const trial = this.windTrial;
    if (!trial) return;
    if (this.archery)
      this.archery.drift = trial.isDrifting ? trial.drift : null;
    this.player?.setPush(trial.push.x, trial.push.y);
  }

  private releaseWindTrial(): void {
    const trial = this.windTrial;
    if (!trial) return;
    const archery = this.archery;
    if (archery) {
      archery.removeHuntable(trial.target);
      archery.fireGate = null;
      archery.aimPlane = null;
      archery.drift = null;
      archery.events.off('fired', this.windShotFired);
      archery.events.off('impact', this.windShotMissed);
    }
    this.player?.setPush(0, 0);
    this.windTrial = null;
  }

  private async warmUp(onProgress: (share: number) => void): Promise<void> {
    this.isWarming = true;
    try {
      await warmShaders({
        renderer: this.renderer.instance,
        scene: this.world.scene,
        camera: this.camera.instance,
        target: this.postFx.sceneTarget,
        targets: [
          ...(this.rabbits ? [this.rabbits] : []),
          ...(this.herons ? [this.herons] : []),
          ...(this.ducks ? [this.ducks] : []),
          ...(this.deer ? [this.deer] : []),
          ...(this.wolves ? [this.wolves] : []),
          ...(this.kiro ? [this.kiro] : []),
          ...(this.beachCritters?.kinds ?? []),
          ...(this.bats ? [this.bats] : []),
          this.itemTag,
        ],
        onProgress,
      });
      this.unseenDraws.drawAll();
      this.postFx.warmUp();
      this.world.water?.toonRipples.warmUp(this.renderer.instance);
      this.landingDust?.warmUp();
    } finally {
      this.isWarming = false;
    }
  }

  private createPlayer(regionUnlock: RegionUnlock): Player {
    const { heightField, regions, navGrid, forestCover } = this.world;
    if (!heightField || !regions || !navGrid || !forestCover) {
      throw new Error('Inyo needs the loaded terrain');
    }
    const { nearTree, deepForest, safeMinY, safeMaxY, snapBelow, snapAbove } =
      PLAYER.spawn;
    const ground = {
      height: (x: number, z: number) => heightField.getHeight(x, z),
      isOpen: (x: number, z: number) =>
        forestCover.isOpen(x, z, nearTree, deepForest),
      isUnlocked: (x: number, z: number) =>
        regionUnlock.isUnlocked(navGrid.regionAt(x, z)),
    };
    const start = regions.starts[regionUnlock.frontier] ?? { x: 0, z: 0 };
    const shrine = regions.seeds[regionUnlock.frontier] ?? start;
    const saved = this.save.get('player');
    const usable =
      saved?.y !== undefined &&
      saved.y >= safeMinY &&
      saved.y <= safeMaxY &&
      ground.isUnlocked(saved.x, saved.z)
        ? saved
        : null;
    const beach = saved ? null : ARRIVAL.stand;
    const spot = usable ??
      beach ??
      findSafeSpawn(ground, start.x, start.z, true) ?? {
        x: start.x,
        z: start.z,
      };
    const kept = usable !== null;
    const perch = kept
      ? this.world.perchHeight(spot.x, usable.y, spot.z)
      : null;
    const floor = heightField.getHeight(spot.x, spot.z);
    const swimming =
      kept && perch === null && WATER.level - floor >= PLAYER.swim.minDepth;
    let feetY = floor;
    if (perch !== null) feetY = perch + PLAYER.spawn.perchLift;
    else if (swimming) feetY = PlayerSwim.restFeetY();
    else if (
      kept &&
      usable.y >= floor - snapBelow &&
      usable.y <= floor + snapAbove
    ) {
      feetY = usable.y;
    } else if (kept) {
      feetY = floor + 1;
    }
    const { spots, faceWithin, faceAside } = STICK.ground;
    const stick = spots.find(
      ({ x, z }) => Math.hypot(x - spot.x, z - spot.z) <= faceWithin,
    );
    const ahead = stick ?? shrine;
    const aside = stick ? faceAside : 0;
    const spawnYaw = kept
      ? usable.yaw
      : Math.atan2(ahead.x - spot.x, ahead.z - spot.z) + aside;
    if (kept && usable.camera) this.camera.restore(usable.camera);
    else
      this.camera.restore({
        ...this.camera.orientation,
        azimuth: spawnYaw + Math.PI,
      });
    this.camera.snap();

    return new Player({
      scene: this.world.scene,
      physics: this.physics,
      heightField,
      input: this.input,
      model: this.assets.get('inyoModel'),
      faces: this.assets.get('inyoFaces'),
      spawn: new THREE.Vector3(spot.x, feetY, spot.z),
      spawnYaw,
      spawnSwimming: swimming,
      vitals: saved ? { hearts: saved.hearts, gold: saved.gold } : null,
    });
  }

  private createArchery(player: Player): Archery {
    const { heightField } = this.world;
    if (!heightField) throw new Error('Archery needs the loaded terrain');

    const archery = new Archery({
      scene: this.world.scene,
      sound: this.soundEngine,
      physics: this.physics,
      heightField,
      player,
      trunks: this.world.trees,
      bow: this.assets.get('bowModel'),
      quiver: this.assets.get('quiverModel'),
      arrow: this.assets.get('arrowModel'),
      glowTextures: {
        lightning: this.assets.get('arrowGlowLightning'),
        poison: this.assets.get('arrowGlowPoison'),
      },
      skullTexture: this.assets.get('poisonSkull'),
    });
    if (this.world.poolWater) archery.setBasin(this.world.poolWater);
    archery.events.on('brushed', ({ point, kind }) => {
      this.rustleTree(point);
      if (kind === 'fire') this.world.wildFire?.igniteCrown(point);
    });
    archery.events.on('landed', this.scareNear);
    archery.events.on('struck', ({ huntable, index }) => {
      if (!this.shrineHall) this.animalFires?.strike(huntable, index);
    });
    archery.events.on('trunkStruck', ({ treeX, treeZ, kind }) => {
      if (kind === 'fire') this.world.wildFire?.igniteTree(treeX, treeZ);
    });
    archery.events.on('flown', (path) => {
      if (this.shrineHall) return;
      if (path.kind === 'fire') this.world.wildFire?.sweep(path.from, path.to);
      this.yutaVisit?.feel(path);
    });
    archery.events.on('splashed', ({ point, velocity }) => {
      const { water, poolWater } = this.world;
      const isPool = this.shrineHall ?? poolWater?.covers(point.x, point.z);
      (isPool ? poolWater : water)?.foam.arrow(point, velocity);
    });
    archery.events.on('burst', ({ point, kind, direction }) => {
      if (kind === 'fire' && !this.shrineHall)
        this.world.wildFire?.ignite(point, direction);
    });
    return archery;
  }

  private createBoat(player: Player, regionUnlock: RegionUnlock): Boat {
    const { heightField, navGrid } = this.world;
    if (!heightField || !navGrid)
      throw new Error('The boat needs the loaded terrain');

    const boat = new Boat({
      scene: this.world.scene,
      physics: this.physics,
      input: this.input,
      player,
      heightField,
      foam: this.world.water?.foam ?? null,
      waterline: this.world.water?.waterline ?? null,
      boat: this.assets.get('boatModel'),
      save: this.save.get('boat'),
      regionAt: (x, z) => navGrid.regionAt(x, z),
      isRegionUnlocked: (region) => regionUnlock.isUnlocked(region),
      isBorderOpen: (from, to) =>
        regionUnlock.openPairKeys.has(Regions.pairKey(from, to)),
      isUnderArch: (x, z) => this.world.villages?.isUnderArch(x, z) ?? false,
    });
    boat.events.on('boarded', () => {
      this.pauseWeapon();
    });
    return boat;
  }

  private petLeader(player: Player): PetLeader {
    if (this.leader) return this.leader;
    this.leader = new PetLeader(player, this.world.petGround);
    this.leader.update();
    return this.leader;
  }

  private swimmerGrid(): NavGrid {
    const { heightField } = this.world;
    if (!heightField) throw new Error('Swimmers need the loaded terrain');
    if (this.swimGrid) return this.swimGrid;
    const grid = new NavGrid(
      this.assets.get('navGrid'),
      (x, z) => heightField.getHeight(x, z),
      true,
    );
    grid.regionMask = NAVIGATION.companionAllowed;
    this.world.blockProps(grid, 'pet', true);
    this.swimGrid = grid;
    return grid;
  }

  private gridForKiro(): NavGrid {
    const { heightField } = this.world;
    if (!heightField) throw new Error('Kiro needs the loaded terrain');
    if (this.kiroGrid) return this.kiroGrid;
    const grid = new NavGrid(this.assets.get('navGrid'), (x, z) =>
      heightField.getHeight(x, z),
    );
    grid.regionMask = NAVIGATION.companionAllowed;
    this.world.blockProps(grid, 'pet');
    this.kiroGrid = grid;
    return grid;
  }

  private gridForMounts(): NavGrid {
    if (this.mountGrid) return this.mountGrid;
    const grid = this.swimmerGrid().copy();
    this.world.blockForMounts(grid);
    this.mountGrid = grid;
    return grid;
  }

  private setYuta(player: Player): void {
    const { yutaCamp, heightField, wildFire, dayNight } = this.world;
    if (!yutaCamp || !heightField || !wildFire)
      throw new Error('Yuta needs the loaded terrain');
    if (this.save.get('yuta').hasLeft) {
      yutaCamp.abandon();
      return;
    }
    this.yutaVisit = new YutaVisit({
      player,
      camp: yutaCamp,
      heightField,
      fire: wildFire,
      dayNight,
      assets: this.assets,
      save: this.save,
      sound: this.soundEngine,
      camera: this.camera,
      bearEyes: this.bearEyes,
      hud: this.hud,
      notices: this.notices,
      box: this.talkBox,
      honey: () => this.inventory.count(YUTA_TALK.honey.id),
      leaveMount: (place) => {
        const { mount } = this;
        if (!mount?.isRiding) return;
        mount.release();
        mount.waitBeside(place, YUTA_TALK.mountAside);
      },
    });
    this.yutaVisit.events.on('given', () => {
      this.welcomeKuma();
    });
  }

  private get canTalkToYuta(): boolean {
    return (
      !this.shrineHall &&
      !this.isInyoHunted() &&
      (this.yutaVisit?.canTalk ?? false)
    );
  }

  private tryTalkToYuta(): boolean {
    if (!this.yutaVisit || !this.canTalkToYuta) return false;
    this.pauseWeapon();
    this.input.releaseHeld();
    this.yutaVisit.startTalk();
    return true;
  }

  private welcomeKuma(): void {
    const { bear, loadout } = this;
    const { yutaCamp } = this.world;
    if (!bear || !loadout || !yutaCamp) return;
    const { id, need } = YUTA_TALK.honey;
    this.inventory.remove(id, need);
    this.yutaVisit?.removeKuma();
    bear.waitAt(yutaCamp.kumaWalk.end);
    loadout.earnCompanion('kuma');
    loadout.welcome('kuma');
    this.save.set('yuta', {
      leaveAt: this.world.dayNight.gameHours + YUTA.stay,
    });
    this.save.set('bear', bear.snapshot);
    this.save.set('loadout', loadout.saveState);
    this.notices.showCard({
      kicker: 'Companion',
      name: 'Kuma',
      stat: 'Ride and fight',
      text: 'Press F next to him to ride, Space to attack. On foot, he protects you.',
      art: '/assets/textures/icons/companions/kuma.webp',
    });
  }

  private readonly testYuta = (visit: YutaTestVisit): void => {
    const { player, yutaVisit } = this;
    if (!player || yutaVisit?.isTalking) return;
    const isGiven = visit === 'lastDay' || visit === 'leave';
    const stay = visit === 'leave' ? 0 : YUTA.stay;
    this.save.set('yuta', {
      hasMet: visit !== 'first',
      hasAgreed: visit !== 'first' && visit !== 'undecided',
      leaveAt: isGiven ? this.world.dayNight.gameHours + stay : null,
      hasLeft: false,
    });
    const { id, need } = YUTA_TALK.honey;
    if (visit === 'short' || visit === 'enough') {
      this.inventory.remove(id, this.inventory.count(id));
      this.inventory.add(id, visit === 'enough' ? need : need - 1);
    }
    if (!yutaVisit?.canReplay(isGiven)) {
      window.location.reload();
      return;
    }
    if (isGiven) yutaVisit.removeKuma();
    if (visit === 'leave') return;
    this.jumpTo(player, player.position.clone());
    yutaVisit.startTalk();
  };

  private createHorse(player: Player, regionUnlock: RegionUnlock): Mount {
    const horse = this.createMount(
      {
        config: HORSE,
        model: this.assets.get('horoModel'),
        save: this.save.get('horse'),
        isOut: this.save.get('loadout')?.companion === 'horo',
      },
      this.horseSounds,
      player,
      regionUnlock,
    );
    horse.events.on('dismounted', () => {
      const { lessons } = this;
      if (lessons.isOnScreen && lessons.activeId === 'riding')
        lessons.signal('horseLeft');
    });
    horse.events.on('reared', () => {
      this.lessons.signal('horseTrick');
    });
    horse.events.on('jumped', () => {
      this.lessons.signal('horseTrick');
    });
    return horse;
  }

  private createBear(player: Player, regionUnlock: RegionUnlock): Mount {
    const bear = this.createMount(
      {
        config: BEAR,
        model: this.assets.get('kumaModel'),
        save: this.save.get('bear'),
        isOut: this.save.get('loadout')?.companion === 'kuma',
      },
      this.bearSounds,
      player,
      regionUnlock,
    );
    bear.events.on('dismounted', () => {
      const { lessons } = this;
      if (lessons.isOnScreen && lessons.activeId === 'ridingKuma')
        lessons.signal('kumaLeft');
    });
    bear.events.on('attacked', () => {
      this.lessons.signal('kumaAttacked');
    });
    return bear;
  }

  private createMount(
    own: Pick<MountSetup, 'config' | 'model' | 'save' | 'isOut'>,
    sounds: MountSounds,
    player: Player,
    regionUnlock: RegionUnlock,
  ): Mount {
    const { heightField, navGrid, wildFire } = this.world;
    if (!heightField || !navGrid || !wildFire)
      throw new Error(`${own.config.name} needs the loaded terrain`);

    const mount = new Mount({
      ...own,
      scene: this.world.scene,
      physics: this.physics,
      input: this.input,
      player,
      leader: this.petLeader(player),
      fightView: this.fightView,
      pulled: this.pulledFoe,
      heightField,
      petGround: this.world.petGround,
      navGrid: this.gridForMounts(),
      fire: wildFire,
      keepOuts: this.world.mountKeepOuts,
      camera: this.camera.instance,
      pixelHeight: () => this.viewport.height * this.viewport.dpr,
      isOpen: (x, z) => regionUnlock.isUnlocked(navGrid.regionAt(x, z)),
      findFoe: this.findMountFoe,
    });
    const spot = (): SoundPosition => {
      const { x, y, z } = mount.group.position;
      return { x, y, z };
    };
    mount.events.on('mounted', () => {
      this.pauseWeapon();
      sounds.onMount(spot());
    });
    mount.events.on('reared', () => {
      sounds.onRear(spot());
    });
    mount.events.on('jumped', () => {
      sounds.onJump(spot());
    });
    mount.events.on('landed', () => {
      sounds.onLand(spot());
    });
    mount.events.on('attacked', () => {
      this.wolves?.dodgeSwing();
      sounds.onAttack(spot());
    });
    mount.events.on('spooked', () => {
      sounds.onSpook(spot());
    });
    mount.events.on('bitten', () => {
      sounds.onBitten(spot());
    });
    mount.events.on('struck', (blow) => {
      this.wolves?.strike({ ...blow, hits: blow.wolfHits });
      this.bonkies?.strike(blow);
      mount.noteHit(blow.id);
    });
    mount.events.on('knockedDown', () => {
      const { mountDowned, mountDownedRiding } = FIELD_NOTICES;
      const text = mount.isRiding ? mountDownedRiding : mountDowned;
      this.notices.showToast({
        text: text
          .replace('{name}', mount.name)
          .replace('{ride}', keyLabel(KEY_BINDINGS.ride[0])),
        kind: 'warn',
        icon: 'paw',
        hold: 5,
      });
    });
    mount.events.on('called', () => {
      this.soundEngine.play('inyo_whistle_call', { position: player.position });
    });
    mount.events.on('answered', () => {
      sounds.onAnswer(spot());
    });
    mount.events.on('unreachable', () => {
      this.notices.showToast({
        text: FIELD_NOTICES.mountUnreachable.replace('{name}', mount.name),
        kind: 'warn',
        icon: 'info',
      });
    });
    mount.events.on('step', ({ strength, ...at }) => {
      sounds.onStep(at, strength);
    });
    return mount;
  }

  private createMountSounds(config: MountSoundsConfig): MountSounds {
    return new MountSounds({
      config,
      sound: this.soundEngine,
      surfaceAt: (x, y, z) => this.playerSounds.surfaceAt(x, y, z),
    });
  }

  private createMountTracks(mount: Mount, config: MountConfig): MountTracks {
    return new MountTracks({
      mount,
      config,
      prints: [this.world.sandPrints, this.world.snowCover],
      dust: this.landingDust,
      foam: this.world.water?.foam ?? null,
      pool: this.world.poolWater,
      surfaceAt: (x, y, z) => this.playerSounds.surfaceAt(x, y, z),
    });
  }

  private createGlider(player: Player): Glider {
    const { heightField } = this.world;
    if (!heightField) throw new Error('The glider needs the loaded terrain');

    return new Glider({
      scene: this.world.scene,
      input: this.input,
      player,
      heightField,
      camera: this.camera.instance,
      model: this.assets.get('gliderModel'),
    });
  }

  private createRingTrial(player: Player): RingTrial {
    const { heightField } = this.world;
    if (!heightField)
      throw new Error('The ring trial needs the loaded terrain');
    const spire = SPIRES.sites.findIndex(({ id }) => id === 'ringSpire');
    const goal = this.world.spires?.tops[spire];
    if (!goal) throw new Error('The ring trial needs its spire');
    const trial = new RingTrial({
      scene: this.world.scene,
      player,
      heightField,
      model: this.assets.get('trialRingModel'),
      goal,
      isRewardTaken: () => this.chests?.isOpened(RING_TRIAL.chest) ?? false,
    });
    trial.events.on('visit', ({ spot, yaw }) => {
      this.jumpTo(player, spot, yaw);
    });
    trial.events.on('approached', () => {
      this.introduceTrial(FIELD_NOTICES.ringsTitle, RING_TRIAL.region);
      this.notices.showToast({
        text: FIELD_NOTICES.ringsStart.replace(
          '{glide}',
          keyLabel(KEY_BINDINGS.glide[0]),
        ),
        icon: 'trial-ring',
      });
    });
    trial.events.on('taken', (count) => {
      this.ringCount.show(count);
      this.glider?.raise(RING_TRIAL.lift);
    });
    trial.events.on('completed', () => {
      this.ringCount.show(null);
      this.chests?.unseal(RING_TRIAL.chest);
      if (this.chests) this.save.set('chests', this.chests.saveState);
      this.notices.showTitle({
        title: SHRINE_COACH.complete,
        sub: FIELD_NOTICES.ringsTitle,
        isMessage: true,
        hold: 4.2,
      });
      this.notices.showToast({
        text: FIELD_NOTICES.ringsDone,
        icon: 'trial-ring',
      });
    });
    trial.events.on('abandoned', () => {
      this.chests?.seal(RING_TRIAL.chest);
      if (this.chests) this.save.set('chests', this.chests.saveState);
      this.notices.showToast({
        text: FIELD_NOTICES.ringsAbandoned,
        icon: 'trial-ring',
      });
    });
    trial.events.on('reset', ({ taken, total, isOnGoal }) => {
      this.ringCount.show(null);
      const why = isOnGoal
        ? FIELD_NOTICES.ringsShort
        : FIELD_NOTICES.ringsMissed;
      this.notices.showToast({
        text: `${String(taken)} of ${String(total)} rings. ${why}`,
        icon: 'trial-ring',
      });
    });
    return trial;
  }

  private introduceTrial(title: string, region: number): void {
    if (this.introducedTrials.has(title)) return;
    this.introducedTrials.add(title);
    this.notices.showTitle({
      title,
      sub: REGIONS.titles[region] ?? '',
      region,
    });
  }

  private createHurdleTrial(player: Player, horse: Mount): HurdleTrial {
    const { heightField, navGrid } = this.world;
    if (!heightField || !navGrid)
      throw new Error('The hurdle trial needs the loaded terrain');
    const trial = new HurdleTrial({
      scene: this.world.scene,
      physics: this.physics,
      player,
      horse,
      isHorseEarned: () => this.loadout?.hasCompanion('horo') ?? false,
      heightField,
      navGrids: [
        navGrid,
        this.swimmerGrid(),
        this.gridForMounts(),
        this.gridForKiro(),
      ],
      model: this.assets.get('trialHurdleModel'),
    });
    trial.events.on('visit', ({ spot, yaw }) => {
      this.jumpTo(player, spot, yaw);
    });
    trial.events.on('completed', () => {
      this.save.set('hurdles', { best: trial.best });
      this.chests?.unseal(HURDLE_TRIAL.chest);
      if (this.chests) this.save.set('chests', this.chests.saveState);
    });
    trial.events.on('returned', ({ yaw }) => {
      this.camera.restore({
        ...this.camera.orientation,
        azimuth: yaw + Math.PI,
      });
      this.camera.snap();
    });
    this.hurdleHud.link(trial, this.notices);
    return trial;
  }

  private readonly goToMask = (id: MaskId): void => {
    const { player, shrineTravel, shrineHall } = this;
    const mask = MASKS.list.find((one) => one.id === id);
    const point = this.groundMasks?.standBy(id);
    if (!player || !mask || !point || !shrineTravel || shrineTravel.isBusy)
      return;
    const isInHall = mask.spot.place === 'hall';
    if (shrineHall && isInHall && shrineHall.region === mask.region) {
      player.teleport(point);
      return;
    }
    if (shrineHall) {
      shrineTravel
        .leave(SHRINES.sites[mask.region].color, () => {
          this.closeShrineHall(
            isInHall ? shrineTravel.returnPoint : point,
            player.facing,
          );
          return Promise.resolve();
        })
        .then(() => {
          if (isInHall) this.goToMask(id);
        })
        .catch(console.error);
      return;
    }
    const hall = Game.HALL_NAMES.find(
      (name) => SHRINE_HALLS[name].region === mask.region,
    );
    if (!isInHall) this.jumpTo(player, point);
    else if (hall)
      this.travelToShrine(hall, () => {
        player.teleport(point);
      });
  };

  private jumpTo(player: Player, spot: THREE.Vector3, yaw?: number): void {
    this.mount?.release();
    if (this.boat?.isRiding) this.boat.interact();
    player.teleport(spot, yaw);
    this.kiro?.warpNextFrame();
  }

  private updateRingTrial(delta: number): void {
    const { ringTrial } = this;
    if (!ringTrial) return;
    ringTrial.update(
      delta,
      this.world.dayNight.current,
      this.world.windLines?.wetness ?? 0,
    );
    if (ringTrial.isPlayerInArea) this.glider?.repack();
  }

  private updateHurdleTrial(delta: number): void {
    const { hurdleTrial } = this;
    if (!hurdleTrial) return;
    hurdleTrial.update(delta);
    this.hurdleHud.update(hurdleTrial);
    if (hurdleTrial.guide && !hurdleTrial.isDone)
      this.introduceTrial(FIELD_NOTICES.hurdlesTitle, HURDLE_TRIAL.region);
    this.hud.isRacing = hurdleTrial.isActive;
  }

  private linkBones(player: Player, kiro: Kiro): void {
    const { heightField } = this.world;
    this.world.bones?.events.on('visit', (spot) => {
      const ground = heightField?.getHeight(spot.x, spot.z) ?? spot.y;
      player.teleport(new THREE.Vector3(spot.x, ground, spot.z));
      kiro.warpNextFrame();
    });
  }

  private cameraFocus(): THREE.Vector3 {
    const player = this.player;
    if (!player) return this.emptyFocus;
    const isViewing = this.scope?.isViewing ?? false;
    const { horse, boat } = isViewing
      ? SCOPE.seatDrop
      : { horse: this.mount?.cameraDrop ?? 0, boat: 0 };
    let lift = boat;
    if (player.isRiding) lift = horse;
    else if (!player.isInBoat)
      lift = this.world.floatingRocks?.liftUnder(player.groundCollider) ?? 0;
    const spot = player.isRiding ? this.mount?.cameraSeat : null;
    const focus = this.steadyFocus.copy(spot ?? player.position);
    focus.y -= lift;
    if (!player.isRiding && !player.isInBoat)
      focus.y = Math.max(focus.y, PlayerSwim.restFeetY());
    return focus;
  }

  private linkSpires(player: Player): void {
    const visit = (spot: THREE.Vector3): void => {
      this.jumpTo(player, spot);
    };
    this.world.spires?.events.on('visit', visit);
    this.world.floatingRocks?.events.on('visit', visit);
    this.world.villages?.events.on('visit', visit);
  }

  private createSpringPads(player: Player): SpringPads {
    const { heightField } = this.world;
    if (!heightField) throw new Error('Spring pads need the loaded terrain');
    const springPads = new SpringPads({
      scene: this.world.scene,
      physics: this.physics,
      player,
      heightField,
      placement: parsePlacement(this.assets.get('springPadPlacement')),
      stones: parsePlacement(this.assets.get('springPadStones')),
      rockModels: [
        this.assets.get('rock1Model'),
        this.assets.get('rock2Model'),
        this.assets.get('rock3Model'),
        this.assets.get('rock4Model'),
        this.assets.get('rock5Model'),
      ],
      rockTexture: this.assets.get('rockTexture'),
      plate: this.assets.get('springPadModel'),
      coil: this.assets.get('springPadCoilModel'),
    });
    springPads.events.on('launched', () => {
      this.glider?.repack();
      if (this.archery?.isActive) this.pauseWeapon();
    });
    this.world.grass?.setSprings(springPads.positions);
    return springPads;
  }

  private createBees(player: Player, archery: Archery): Bees {
    const { heightField, trees } = this.world;
    if (!heightField || !trees) throw new Error('Bees need the loaded terrain');

    const bees = new Bees({
      scene: this.world.scene,
      player,
      heightField,
      trees,
      placement: parsePlacement(this.assets.get('beehivePlacement')),
      bee: this.assets.get('beeModel'),
      hive: this.assets.get('beehiveModel'),
    });
    archery.addHuntable(bees.hives);
    archery.addHuntable(bees.swarm);
    this.animalFires?.add(bees.swarm);
    bees.events.on('burnt', (bee) => {
      this.animalFires?.light(bees.swarm, bee);
    });
    bees.events.on('sting', (damage) => {
      player.sting(damage);
    });
    bees.events.on('honeyPicked', (count) => {
      for (let i = 0; i < count; i++) this.pickUpFood('honey');
    });
    return bees;
  }

  private createHerons(archery: Archery, blood: Blood): Herons {
    const { heightField, regions, water } = this.world;
    if (!heightField || !regions)
      throw new Error('Herons need the loaded terrain');
    const herons = new Herons({
      scene: this.world.scene,
      heightField,
      regions,
      model: this.assets.get('heronModel'),
      koiPlacement: parsePlacement(this.assets.get('koiPlacement')),
      snowLift: this.snowLift,
      foam: water?.foam ?? null,
      cooldowns: this.save.get('hunts'),
      bloodPools: blood.pools,
    });
    archery.addHuntable(herons);
    this.animalFires?.add(herons);
    herons.events.on('caught', () => {
      this.pickUpFood('heronMeat');
    });
    return herons;
  }

  private createDucks(archery: Archery, blood: Blood): Ducks {
    const { heightField, regions, water } = this.world;
    if (!heightField || !regions)
      throw new Error('Ducks need the loaded terrain');
    const ducks = new Ducks({
      scene: this.world.scene,
      heightField,
      regions,
      model: this.assets.get('duckModel'),
      foam: water?.foam ?? null,
      cooldowns: this.save.get('hunts'),
      bloodPools: blood.pools,
    });
    archery.addHuntable(ducks);
    this.animalFires?.add(ducks);
    ducks.events.on('caught', () => {
      this.pickUpFood('duckMeat');
    });
    return ducks;
  }

  private createKoi(archery: Archery): Koi {
    const { heightField } = this.world;
    if (!heightField) throw new Error('Koi need the loaded terrain');

    const koi = new Koi({
      scene: this.world.scene,
      heightField,
      placement: parsePlacement(this.assets.get('koiPlacement')),
      lilies: parsePlacement(this.assets.get('lilyPadPlacement')),
      foam: this.world.water?.foam ?? null,
      model: this.assets.get('koiModel'),
      cooldowns: this.save.get('hunts'),
    });
    archery.addHuntable(koi);
    koi.events.on('caught', () => {
      this.pickUpFood('rawFish');
    });
    return koi;
  }

  private createForage(player: Player, archery: Archery): Forage {
    const { heightField, trees } = this.world;
    if (!heightField || !trees)
      throw new Error('Forage needs the loaded terrain and trees');
    const forage = new Forage({
      scene: this.world.scene,
      placement: parsePlacement(this.assets.get('foragePlacement')),
      coconutHolds: parsePlacement(this.assets.get('coconutHolds')),
      carryPalm: (palm, point) => trees.carryPalm(palm, point),
      model: this.assets.get('forageModel'),
      cooldowns: this.save.get('hunts'),
      saved: this.save.get('forage'),
      day: () => this.world.dayNight.dayCount,
      groundHeight: (x, z) => heightField.getHeight(x, z),
      snowLift: this.snowLift,
      snowOpacity: () => this.world.snowCover?.opacity ?? 0,
      foam: this.world.water?.foam ?? null,
    });
    forage.fill(player.position);
    forage.events.on('shaken', this.rustleTree);
    archery.addHuntable(forage);
    forage.events.on('picked', (food) => {
      this.pickUpFood(food);
    });
    return forage;
  }

  private createBlood(archery: Archery): Blood {
    const { heightField } = this.world;
    if (!heightField) throw new Error('Blood needs the loaded terrain');

    const blood = new Blood({
      scene: this.world.scene,
      heightField,
      snowLift: this.snowLift,
    });
    archery.events.on('bled', ({ point, direction }) => {
      blood.spray.spawn(point, direction);
    });
    return blood;
  }

  private createPlayerSplashes(player: Player): PlayerSplashes | null {
    const { water } = this.world;
    if (!water) return null;
    return new PlayerSplashes({
      player,
      foam: water.foam,
      covers: () => true,
      stepScale: () => 1,
    });
  }

  private createPoolSplashes(player: Player): PlayerSplashes | null {
    const { poolWater } = this.world;
    if (!poolWater) return null;
    return new PlayerSplashes({
      player,
      foam: poolWater.foam,
      covers: (x, z) => poolWater.covers(x, z),
      stepScale: (feetY) => poolWater.stepScale(feetY),
      wakeFrom: POOL_WATER.wakeFrom,
    });
  }

  private updatePool(delta: number): void {
    if (!this.player) return;
    this.poolSplashes?.update(delta);
    this.world.poolWater?.update(
      this.player.position,
      this.camera.instance,
      this.world.dayNight.current,
      delta,
      this.player.isInBoat,
    );
  }

  private createLandingDust(player: Player): LandingDust {
    const { heightField, terrainMaterial } = this.world;
    const terrainProbe = terrainMaterial?.uniforms.uAlbedoProbe;
    if (!heightField || !terrainProbe)
      throw new Error('Landing dust needs the loaded terrain');

    const dust = new LandingDust({
      scene: this.world.scene,
      renderer: this.renderer.instance,
      heightField,
      terrainProbe: terrainProbe as THREE.IUniform<number>,
      surfaces: this.physics.surfaces,
      player,
      snow: () => this.world.snowCover,
      isInHall: () => this.shrineHall !== null,
      isInPool: (feet) => this.world.poolWater?.isIn(feet) ?? false,
    });
    player.events.on('jumpLanded', ({ moving }) => {
      dust.onJumpLanded(moving);
    });
    return dust;
  }

  private createRabbits(archery: Archery, blood: Blood): Rabbits {
    const { heightField, navGrid, regions } = this.world;
    if (!heightField || !navGrid || !regions)
      throw new Error('Rabbits need the loaded terrain');

    const rabbits = new Rabbits({
      scene: this.world.scene,
      heightField,
      navGrid,
      regions,
      placement: parsePlacement(this.assets.get('rabbitPlacement')),
      model: this.assets.get('rabbitModel'),
      brown: this.assets.get('rabbitBrownTexture'),
      white: this.assets.get('rabbitWhiteTexture'),
      cooldowns: this.save.get('hunts'),
      isWinter: () => this.world.calendar.season === 'winter',
      snowLift: this.snowLift,
      bloodPools: blood.pools,
    });
    archery.addHuntable(rabbits);
    this.animalFires?.add(rabbits);
    rabbits.events.on('caught', () => {
      this.pickUpFood('rawMeat');
    });
    return rabbits;
  }

  private createDeer(archery: Archery, blood: Blood): DeerHerds {
    const { heightField, navGrid, regions } = this.world;
    if (!heightField || !navGrid || !regions)
      throw new Error('Deer need the loaded terrain');

    const deer = new DeerHerds({
      scene: this.world.scene,
      heightField,
      navGrid,
      regions,
      placement: parsePlacement(this.assets.get('deerPlacement')),
      stag: this.assets.get('stagModel'),
      doe: this.assets.get('doeModel'),
      cooldowns: this.save.get('hunts'),
      hour: () => this.world.dayNight.hour,
      snowLift: this.snowLift,
      bloodPools: blood.pools,
    });
    archery.addHuntable(deer);
    this.animalFires?.add(deer);
    deer.events.on('caught', () => {
      this.pickUpFood('venison');
    });
    return deer;
  }

  private pawSink(player: Player): WolfPawSink {
    const { radius } = WOLVES.paws;
    return {
      near: (x, z) =>
        (player.position.x - x) ** 2 + (player.position.z - z) ** 2 <
        radius * radius,
      paw: (x, z, heading, length, width, gait, depth) => {
        const { poolWater } = this.world;
        if (poolWater?.covers(x, z)) {
          const yaw = Math.atan2(Math.cos(heading), Math.sin(heading));
          poolWater.paw(x, z, yaw);
          return;
        }
        this.world.sandPrints?.addPaw(
          x,
          z,
          heading,
          length,
          width,
          gait,
          depth,
        );
        this.world.snowCover?.addPaw(x, z, heading, length, width, gait, depth);
      },
    };
  }

  private createWolves(
    player: Player,
    archery: Archery,
    blood: Blood,
    rabbits: Rabbits,
  ): WildWolves {
    const { heightField, navGrid } = this.world;
    if (!heightField || !navGrid)
      throw new Error('Wolves need the loaded terrain');

    const kiroSave = this.save.get('kiro');
    const wolves = new WildWolves({
      sound: this.soundEngine,
      scene: this.world.scene,
      heightField,
      navGrid,
      placement: parsePlacement(this.assets.get('wolfPlacement')),
      model: this.assets.get('wolfModel'),
      kiroClips: this.assets.get('wolfKiroClips'),
      isKiroTamed: !!kiroSave?.isTamed,
      isSentryOut: () => {
        const { chests } = this;
        const { chest } = WOLVES.wild.sentry;
        return !!chests && !chests.isUnsealed(chest) && !chests.isOpened(chest);
      },
      isGuarded: (region) => {
        const unlock = this.regionUnlock;
        return !!unlock && !unlock.isWoken(region);
      },
      kiroCoat: kiroSave?.coat ?? null,
      downed: this.save.get('wolves').downed,
      fights: this.save.get('wolves').fights,
      isPlaying: () => this.hasPlayBegun,
      brown: this.assets.get('wolfBrownTexture'),
      grey: this.assets.get('wolfGreyTexture'),
      target: player,
      shield: () => this.mount?.shield ?? null,
      prey: rabbits,
      snowLift: this.snowLift,
      bloodPools: blood.pools,
      camera: this.camera.instance,
      cooldowns: this.save.get('hunts'),
      waterLevel: WATER.level,
      hour: () => this.world.dayNight.hour,
      gameHours: () => this.world.dayNight.gameHours,
      sunrise: DAY_NIGHT.dawnStart + DAY_NIGHT.sunriseOffset,
      sunset: DAY_NIGHT.duskEnd + DAY_NIGHT.sunsetOffset,
      isAiming: () => archery.isAiming,
      attachFog: (root) => {
        this.world.fog.attach(root);
      },
      pawSink: this.pawSink(player),
    });
    this.pulledFoe.setWolves(wolves);
    archery.events.on('fired', () => {
      wolves.noteShot();
    });
    archery.events.on('impact', ({ point }) => {
      wolves.noteImpact(point);
    });
    archery.addHuntable(wolves);
    this.animalFires?.add(wolves);
    wolves.events.on('mauled', ({ x, y, z, yaw, sound }) => {
      this.maulPoint.set(x, y, z);
      this.sprayCut(yaw, sound);
    });
    wolves.events.on('sentryBeaten', () => {
      this.unsealChest(WOLVES.wild.sentry.chest, FIELD_NOTICES.sentryBeaten);
    });
    wolves.events.on('meatPicked', () => {
      this.pickUpFood('wolfMeat');
    });
    return wolves;
  }

  private unsealChest(id: string, text: string): void {
    const { chests } = this;
    if (!chests) return;
    chests.unseal(id);
    this.save.set('chests', chests.saveState);
    this.notices.showToast({ text, icon: 'info' });
  }

  private createKiro(
    player: Player,
    archery: Archery,
    wolves: WildWolves,
    rabbits: Rabbits,
    deer: DeerHerds,
    beachCritters: BeachCritters,
  ): Kiro {
    const { heightField, navGrid, wildFire } = this.world;
    if (!heightField || !navGrid || !wildFire)
      throw new Error('Kiro needs the loaded terrain');

    const { petGround } = this.world;
    const grid = this.gridForKiro();
    return new Kiro({
      scene: this.world.scene,
      ground: petGround,
      navGrid: grid,
      wolves,
      brain: wolves.createKiroBrain(grid, petGround),
      fire: wildFire,
      target: player,
      leader: this.petLeader(player),
      pulled: this.pulledFoe,
      band: this.assets.get('kiroBandModel'),
      bandTexture: this.assets.get('kiroBandTexture'),
      markSeenTexture: this.assets.get('kiroHuntMarkSeenTexture'),
      markChaseTexture: this.assets.get('kiroHuntMarkChaseTexture'),
      camera: this.camera.instance,
      prey: [
        ['rabbit', rabbits],
        ...beachCritters.kinds.map((kind) => [kind.name, kind] as const),
        ['deer', deer],
      ],
      isBowOut: () => archery.isActive,
      isAiming: () => archery.isAiming,
      pixelHeight: () => this.viewport.height * this.viewport.dpr,
      save: this.save.get('kiro'),
    });
  }

  private createBeachCritters(archery: Archery): BeachCritters {
    const { heightField } = this.world;
    if (!heightField) throw new Error('Beach critters need the loaded terrain');

    const critters = new BeachCritters({
      scene: this.world.scene,
      heightField,
      placement: parsePlacement(this.assets.get('beachCritterPlacement')),
      crab: this.assets.get('crabModel'),
      turtle: this.assets.get('turtleModel'),
      cooldowns: this.save.get('hunts'),
      snowLift: this.snowLift,
    });
    for (const kind of critters.kinds) {
      archery.addHuntable(kind);
      this.animalFires?.add(kind);
    }
    critters.events.on('caught', (kind) => {
      this.pickUpFood(kind === 'crab' ? 'crabMeat' : 'turtleMeat');
    });
    return critters;
  }

  private settleShrineRewards(loadout: Loadout): void {
    for (const { reward: id, region } of Object.values(SHRINE_HALLS)) {
      if (!id) continue;
      const reward = CHESTS.rewards[id];
      if (this.regionUnlock?.isWoken(region)) giveReward(loadout, reward);
      else if (!loadout.isTesting) takeReward(loadout, reward);
    }
  }

  private syncArrows(archery: Archery, loadout: Loadout): void {
    archery.unlockedKinds.clear();
    for (const kind of loadout.arrows) archery.unlockedKinds.add(kind);
    if (!archery.unlockedKinds.has(archery.kind))
      archery.setKind(ARCHERY.defaultKind);
  }

  private foodModels(): FoodModels | null {
    if (this.foodModelsValue) return this.foodModelsValue;
    const { assets } = this;
    if (!assets.has('foodModel') || !assets.has('cookPotModel')) return null;
    this.foodModelsValue = new FoodModels(
      assets.get('foodModel'),
      assets.get('cookPotModel'),
      (['heronMeatModel', 'duckMeatModel'] as const)
        .filter((id) => assets.has(id))
        .map((id) => assets.get(id)),
    );
    return this.foodModelsValue;
  }

  private inventoryWorld(): InventoryWorld {
    const { assets, regionUnlock, shrineKeys, loadout } = this;
    const model = <
      Id extends
        | 'inyoModel'
        | 'maviModel'
        | 'revaModel'
        | 'shioModel'
        | 'wolfModel'
        | 'horoModel'
        | 'kumaModel',
    >(
      id: Id,
    ) => (assets.has(id) ? assets.get(id) : null);
    const coatId =
      this.kiro?.coat === 'grey' ? 'wolfGreyTexture' : 'wolfBrownTexture';
    const outfitTexture = (id: OutfitId) => {
      const asset = this.outfitAsset(id);
      return asset && assets.has(asset) ? assets.get(asset) : null;
    };
    return {
      preview: {
        inyo: model('inyoModel'),
        faces: assets.has('inyoFaces') ? assets.get('inyoFaces') : null,
        baseMaps: this.player?.baseMaps ?? new Map(),
        mavi: model('maviModel'),
        reva: model('revaModel'),
        shio: model('shioModel'),
        wolf: model('wolfModel'),
        horo: model('horoModel'),
        kuma: model('kumaModel'),
        coat: assets.has(coatId) ? assets.get(coatId) : null,
        mask: (id) => this.groundMasks?.shapes.get(id) ?? null,
        arrowKit: this.archery?.previewKit ?? null,
        bow: assets.has('bowModel') ? assets.get('bowModel') : null,
        weapon: (id, level) =>
          this[id]?.models[id === 'stick' ? level : 0] ?? null,
        outfitAsset: (id) => this.outfitAsset(id),
        outfitTexture,
        hasOutfitTexture: (id) =>
          this.outfitAsset(id) === null || outfitTexture(id) !== null,
        loadOutfit: async (id) => {
          const asset = this.outfitAsset(id);
          if (asset) await assets.load([asset]);
        },
        releaseOutfit: (id) => {
          const asset = this.outfitAsset(id);
          if (
            asset &&
            asset !== this.wornAsset &&
            asset !== this.outfitAsset(loadout?.outfit ?? 'sunny')
          )
            assets.release(asset);
        },
        food: this.foodModels(),
        steamPuff: assets.has('steamPuffTexture')
          ? assets.get('steamPuffTexture')
          : null,
      },
      keys: shrineKeys,
      regionUnlock,
      shrineNames: REGIONS.names.map(
        (name, region) =>
          this.world.shrines?.siteName(region) ?? `${name} Shrine`,
      ),
      loadout,
      archery: this.archery,
      travel: this.travel,
      calendar: this.world.calendar,
      hour: this.world.dayNight.hour,
      clockText: this.calendarRing.timeText,
      player: this.player?.position ?? null,
      tameableWolf: this.kiro?.isTamed
        ? null
        : (this.wolves?.tameable?.agent ?? null),
      isRiding: this.mount?.isRiding ?? false,
      kiroCoat: this.kiro?.coat ?? 'brown',
      trackedKey: this.objectiveTracker?.pinnedKey ?? null,
      isLearned: (flag) => this.isLearned(flag),
      knows: (fact) =>
        'trait' in fact
          ? this.inventory.knowsTrait(fact.trait)
          : this.inventory.isKnown(fact.recipe),
      isSolved: (region) =>
        regionUnlock !== null &&
        region === regionUnlock.frontier &&
        regionUnlock.saveState.nagShown === true,
      honeyAsked: this.honeyAsked,
      isQuestDone: (id) => this.isQuestDone(id),
      completion: this.completion,
      track: (key) => {
        if (!this.objectiveTracker) return;
        this.objectiveTracker.pin(key);
        this.save.set('objective', {
          pinnedKey: this.objectiveTracker.pinnedKey,
        });
      },
    };
  }

  private get honeyAsked(): InventoryWorld['honeyAsked'] {
    if (yutaStage(this.save.get('yuta')) !== 'agreed') return null;
    const { id, need } = YUTA_TALK.honey;
    return { count: this.inventory.count(id), need };
  }

  private isQuestDone(id: QuestId): boolean {
    switch (id) {
      case 'rocks':
        return this.loadout?.gear.has('glider') ?? false;
      case 'rings':
        return this.loadout?.hasCompanion('horo') ?? false;
      case 'hurdles':
        return this.chests?.isOpened(HURDLE_TRIAL.chest) ?? false;
      case 'wolf':
        return this.kiro?.isTamed ?? false;
      case 'bear':
        return (
          yutaStage(this.save.get('yuta')) === 'leaving' ||
          this.save.get('yuta').hasLeft
        );
    }
  }

  private get completion(): CompletionCounts {
    return countCompletion({
      regionUnlock: this.regionUnlock,
      shrineKeys: this.shrineKeys,
      chests: this.chests,
      loadout: this.loadout,
      inventory: this.inventory,
      exploration: this.exploration,
      isQuestDone: (id) => this.isQuestDone(id),
    });
  }

  private isLearned(flag: GuideFlag): boolean {
    switch (flag) {
      case 'always':
        return true;
      case 'kiro':
        return this.kiro?.isTamed ?? false;
      case 'reva':
      case 'shio':
      case 'mavi':
      case 'horo':
      case 'kuma':
        return this.loadout?.hasCompanion(flag) ?? false;
    }
  }

  private outfitAsset(id: OutfitId): OutfitAsset | null {
    if (id === 'sunny') return null;
    if (id === 'kiro')
      return KIRO_OUTFIT_TEXTURES[this.save.get('kiro')?.coat ?? 'brown'];
    return OUTFIT_TEXTURES[id];
  }

  private dressInyo(player: Player, loadout: Loadout): void {
    const asset = this.outfitAsset(loadout.outfit);
    if (asset && this.assets.has(asset)) {
      player.wearOutfit(asset, this.assets.get(asset));
      this.wornAsset = asset;
    } else this.wearOutfit(player, loadout.outfit);
    loadout.events.on('worn', (id) => {
      this.wearOutfit(player, id);
    });
  }

  private wearOutfit(player: Player, id: OutfitId): void {
    const asset = this.outfitAsset(id);
    const shown = this.wornAsset;
    if (!asset) {
      player.wearOutfit(null, null);
      if (shown) this.assets.release(shown);
      this.wornAsset = null;
      return;
    }
    this.assets
      .load([asset])
      .then(() => {
        if (this.gameDestroyed || this.loadout?.outfit !== id) return;
        player.wearOutfit(asset, this.assets.get(asset));
        if (shown && shown !== asset) this.assets.release(shown);
        this.wornAsset = asset;
      })
      .catch(console.error);
  }

  private createLoadout(archery: Archery, kiro: Kiro): Loadout {
    const loadout = new Loadout(
      this.save.get('loadout'),
      () => this.world.dayNight.dayCount,
    );
    const apply = (): void => {
      this.sendOut(loadout);
      this.syncArrows(archery, loadout);
    };
    this.settleShrineRewards(loadout);
    const markNew = (): void => {
      const isNew = loadout.hasFresh();
      this.toolWheel.setDot('inventory', isNew);
      this.wheelSlot.hasNew = isNew;
      this.systemMenu.setInventoryDot(isNew);
    };
    loadout.events.on('changed', apply);
    loadout.events.on('changed', markNew);
    loadout.events.on('changed', this.settleWeapons);
    markNew();
    kiro.events.on('tamed', () => {
      loadout.earnCompanion('kiro');
      if (loadout.earnOutfit('kiro')) this.showPetOutfitCard('kiro');
    });
    if (kiro.isTamed) {
      loadout.earnCompanion('kiro');
      loadout.earnOutfit('kiro');
    } else loadout.loseCompanion('kiro');
    if (this.save.get('horse')?.isUnlocked) loadout.earnCompanion('horo');
    apply();
    return loadout;
  }

  private sendOut({ companion, isTesting }: Loadout): void {
    this.mavi?.setOut(companion === 'mavi');
    this.reva?.setOut(companion === 'reva');
    this.shio?.setOut(companion === 'shio');
    if (companion === 'kiro' && isTesting) this.kiro?.lend();
    this.kiro?.setOut(companion === 'kiro');
    this.horse?.setOut(companion === 'horo');
    this.bear?.setOut(companion === 'kuma');
  }

  private createTorch(player: Player): HandTorch {
    return new HandTorch({
      scene: this.world.scene,
      model: this.assets.get('torchModel'),
      bearer: player,
    });
  }

  private createShio(player: Player, koi: Koi): Shio {
    const { heightField, wildFire } = this.world;
    if (!heightField || !wildFire)
      throw new Error('Shio needs the loaded terrain');
    return new Shio({
      scene: this.world.scene,
      model: this.assets.get('shioModel'),
      ground: this.world.petGround,
      navGrid: this.swimmerGrid(),
      player: this.petLeader(player),
      fightView: this.fightView,
      koi,
      fire: wildFire,
      pawSink: this.pawSink(player),
      markSeenTexture: this.assets.get('kiroHuntMarkSeenTexture'),
      markChaseTexture: this.assets.get('kiroHuntMarkChaseTexture'),
      camera: this.camera.instance,
      pixelHeight: () => this.viewport.height * this.viewport.dpr,
    });
  }

  private createShrineKeys(): ShrineKeys {
    const keys = new ShrineKeys(
      parsePlacement(this.assets.get('keysPlacement')),
      this.save.get('shrineKeys'),
    );
    this.world.scene.add(keys.group);
    keys.events.on('collected', ({ key, count }) => {
      const { perRegion, ringArt } = SHRINE_KEYS;
      const shrine = shrineName(key.region);
      this.save.set('shrineKeys', keys.saveState);
      this.notices.showCard({
        kicker:
          count < perRegion ? 'Shrine key found' : 'All shrine keys found',
        name: key.name,
        stat: `${String(count)} of ${String(perRegion)}`,
        text:
          count < perRegion
            ? `Find ${String(perRegion - count)} more to open the ${shrine}.`
            : `You can now open the ${shrine}.`,
        art: ringArt
          .replace('{region}', String(key.region))
          .replace('{found}', String(count)),
      });
      if (count < perRegion || key.region !== this.regionUnlock?.frontier)
        return;
      this.notices.showTitle({
        title: `${shrine} is open`,
        sub: 'Follow the arrow to the shrine',
        isMessage: true,
      });
    });
    return keys;
  }

  private readonly needsBow = (region: number): boolean =>
    Object.values(SHRINE_HALLS).some(
      (hall) => hall.region === region && hall.needsBow,
    ) && !this.hasBow;

  private canOpenShrine(region: number): boolean {
    const { regionUnlock, shrineKeys } = this;
    if (regionUnlock?.isSealed(region)) {
      this.notices.showToast({
        text: 'This shrine is locked for now.',
        kind: 'warn',
        icon: 'shrine',
        hold: 3.6,
      });
      return false;
    }
    const needsBow = this.needsBow(region);
    const hasKeys = !shrineKeys || shrineKeys.hasAll(region);
    if (!needsBow && hasKeys) return true;
    const { perRegion } = SHRINE_KEYS;
    const found = shrineKeys?.count(region) ?? perRegion;
    const keysText = `Locked. You have ${String(found)} of ${String(perRegion)} shrine keys.`;
    const text = [
      ...(hasKeys ? [] : [keysText]),
      ...(needsBow ? [FIELD_NOTICES.shrineNeedsBow] : []),
    ].join(' ');
    this.notices.showToast({ text, kind: 'warn', icon: 'shrine', hold: 4.2 });
    return false;
  }

  private createRegionUnlock(): RegionUnlock {
    const { regions } = this.world;
    if (!regions) throw new Error('Region unlock needs the loaded regions');

    return new RegionUnlock(this.save.get('regions'), regions.adjacency);
  }

  private linkShrines(regionUnlock: RegionUnlock): void {
    const shrines = this.world.shrines;
    if (!shrines) return;
    const aim = (): void => {
      shrines.setFrontier(
        regionUnlock.isComplete ? null : regionUnlock.frontier,
      );
    };
    aim();
    regionUnlock.events.on('unlock', aim);
    regionUnlock.events.on('finish', aim);
    shrines.events.on('nearChanged', ({ region }) => {
      this.shrineNearText =
        region === null ? null : `Enter ${shrines.siteName(region)}`;
    });
    shrines.events.on('enter', ({ region }) => {
      if (!this.canOpenShrine(region)) return;
      const name = Game.HALL_NAMES.find(
        (hall) => SHRINE_HALLS[hall].region === region,
      );
      if (name) this.travelToShrine(name);
    });
  }

  private createBorders(archery: Archery, regionUnlock: RegionUnlock): void {
    const borders = this.world.addBorders(
      this.assets,
      this.physics,
      regionUnlock.openPairKeys,
    );
    const tint = (): void => {
      const { frontier, sequence } = regionUnlock;
      borders.wall.setFrontier(frontier, frontier === sequence[0]);
    };
    tint();
    archery.events.on('deflected', ({ point, collider }) => {
      borders.deflected(point, collider);
      this.shrineHall?.deflected(point, collider);
    });
    regionUnlock.events.on('unlock', ({ openedPairs }) => {
      borders.openPairs(openedPairs);
      tint();
    });
  }

  private createMavi(
    player: Player,
    forage: Forage,
    regionUnlock: RegionUnlock,
  ): Mavi {
    const { heightField, navGrid } = this.world;
    if (!heightField || !navGrid) {
      throw new Error('Mavi needs the loaded terrain');
    }

    return new Mavi({
      scene: this.world.scene,
      model: this.assets.get('maviModel'),
      player: this.petLeader(player),
      bounds: this.petBounds(heightField, MAVI_FLIGHT),
      fightView: this.fightView,
      forage,
      healthShare: () => player.hearts / PLAYER.health.max,
      carried: () => 0,
      isOpen: (x, z) => regionUnlock.isUnlocked(navGrid.regionAt(x, z)),
      isIndoors: () => false,
    });
  }

  private flightBounds(
    heightField: HeightField,
    config: BirdFlightConfig,
  ): FlightBounds {
    const bounds = new FlightBounds(
      heightField,
      config.clearance,
      config.cameraClearance,
    );
    bounds.camera = this.camera.instance.position;
    bounds.buildings = [
      ...(this.world.spires?.obstacles ?? []),
      ...(this.world.floatingRocks?.obstacles ?? []),
      ...(this.world.shrines?.obstacles ?? []),
    ];
    return bounds;
  }

  private petBounds(
    heightField: HeightField,
    config: BirdFlightConfig,
  ): FlightBounds {
    const bounds = this.flightBounds(heightField, config);
    bounds.walls = new BirdWalls(this.physics);
    return bounds;
  }

  private createReva(player: Player, bats: Bats): Reva {
    const { heightField } = this.world;
    if (!heightField) throw new Error('Reva needs the loaded terrain');

    return new Reva({
      scene: this.world.scene,
      model: this.assets.get('revaModel'),
      player: this.petLeader(player),
      bounds: this.petBounds(heightField, REVA_FLIGHT),
      fightView: this.fightView,
      bats,
    });
  }

  private createBats(player: Player, archery: Archery): Bats {
    const { heightField } = this.world;
    if (!heightField) throw new Error('Bats need the loaded terrain');

    const bats = new Bats({
      scene: this.world.scene,
      heightField,
      placement: parsePlacement(this.assets.get('batPlacement')),
      model: this.assets.get('batModel'),
      eyeTexture: this.assets.get('batEyeTexture'),
      cooldowns: this.save.get('hunts'),
      maxHearts: PLAYER.health.max,
      hour: () => this.world.dayNight.hour,
      sunrise: DAY_NIGHT.dawnStart + DAY_NIGHT.sunriseOffset,
      sunset: DAY_NIGHT.duskEnd + DAY_NIGHT.sunsetOffset,
      snowLift: this.snowLift,
      canBite: () => player.hearts > 0,
      bite: (damage, x, z) => player.takeHit(damage, x, z),
    });
    bats.effects = archery.effects;
    archery.addHuntable(bats);
    this.animalFires?.add(bats);
    bats.events.on('burnt', (bat) => {
      this.animalFires?.light(bats, bat);
    });
    bats.events.on('wingPicked', () => {
      this.pickUpFood('batWing');
    });
    return bats;
  }

  private addPlayerDebug(): void {
    if (
      this.debug &&
      this.player &&
      this.archery &&
      this.boat &&
      this.horse &&
      this.bear &&
      this.glider &&
      this.springPads &&
      this.ringTrial &&
      this.hurdleTrial &&
      this.bees &&
      this.koi &&
      this.forage &&
      this.rabbits &&
      this.deer &&
      this.wolves &&
      this.kiro &&
      this.beachCritters &&
      this.bats &&
      this.mavi &&
      this.eagles &&
      this.reva &&
      this.shio &&
      this.loadout &&
      this.regionUnlock &&
      this.world.borders &&
      this.world.yutaCamp &&
      this.blood &&
      this.chests &&
      this.shrineKeys &&
      this.handTorch
    ) {
      this.debug.addPlayer({
        player: this.player,
        archery: this.archery,
        sword: this.sword,
        stick: this.stick,
        groundSticks: this.groundSticks,
        boat: this.boat,
        storyMap: this.arrival?.map?.sheet ?? null,
        jumpToBoatScene: this.jumpToBoatScene,
        horse: this.horse,
        bear: this.bear,
        glider: this.glider,
        springPads: this.springPads,
        ringTrial: this.ringTrial,
        hurdleTrial: this.hurdleTrial,
        bees: this.bees,
        koi: this.koi,
        herons: this.herons,
        ducks: this.ducks,
        forage: this.forage,
        rabbits: this.rabbits,
        deer: this.deer,
        wolves: this.wolves,
        bonkies: this.bonkies,
        kiro: this.kiro,
        beachCritters: this.beachCritters,
        bats: this.bats,
        mavi: this.mavi,
        eagles: this.eagles,
        reva: this.reva,
        shio: this.shio,
        loadout: this.loadout,
        regionUnlock: this.regionUnlock,
        borders: this.world.borders,
        blood: this.blood,
        shrineHall: this.openHall,
        chests: this.chests,
        lessons: this.lessons,
        showCard: this.showRewardCard,
        playEnding: this.playEnding,
        travel: this.travel,
        inventory: this.inventory,
        shrineKeys: this.shrineKeys,
        handTorch: this.handTorch,
        torchSwitch: this.torchSwitch,
        toggleScope: this.toggleScope,
        goToMask: this.goToMask,
        yutaCamp: this.world.yutaCamp,
        testYuta: this.testYuta,
      });
    }
  }

  private setDebug(): void {
    if (isDebugMode()) this.loadDebug().catch(console.error);
  }

  private async loadDebug(): Promise<void> {
    if (!HAS_DEBUG) return;
    const { default: Debug } = await import('./Debug/Debug');
    if (this.gameDestroyed) return;

    this.gpuTimer = new GpuTimer(this.renderer.context);
    this.debug = new Debug({
      time: this.time,
      save: this.save,
      quality: this.quality,
      viewport: this.viewport,
      gpuTimer: this.gpuTimer,
      input: this.input,
      pointer: this.pointer,
      pause: this.pause,
      assets: this.assets,
      renderer: this.renderer,
      postFx: this.postFx,
      physics: this.physics,
      world: this.world,
    });
    if (this.mainLoader) this.debug.addLoader(this.mainLoader);
    this.addPlayerDebug();
  }
}
