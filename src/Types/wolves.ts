import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { WOLF_STATE } from '../Config/wolves';
import type WolfRig from '../Game/Entities/Wolves/WolfRig';
import type NavGrid from '../Game/Sim/Navigation/NavGrid';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { TimeRange, TurnBendConfig } from './animals';
import type { SoundName, SoundPlayer } from './audio';
import type { BloodPool, BloodPoolSpawner } from './blood';
import type { NavPath, SteerAgent } from './navigation';
import type { PlacementSet } from './placement';
import type { StateClock } from './stateMachine';
import type { SnowLift } from './trails';

export type WolfState = (typeof WOLF_STATE)[keyof typeof WOLF_STATE];
export type WolfCoat = 'brown' | 'grey';

export interface WolfClipSpeeds {
  readonly Walk: number;
  readonly Trot: number;
  readonly Run: number;
  readonly Circle: number;
  readonly AttackLunge: number;
  readonly BackStep: number;
}

export interface WolfPawConfig {
  readonly radius: number;
  readonly band: number;
  readonly swing: number;
  readonly size: number;
  readonly minSpeed: number;
  readonly depthWalk: number;
  readonly depthRun: number;
  readonly referenceLength: number; // the wolf length the metres above are for
}

export interface WolfPackConfig {
  readonly offset: number;
  readonly notice: TimeRange & { readonly each: number };
  readonly join: TimeRange;
  readonly look: number;
  readonly approach: {
    readonly leader: TimeRange;
    readonly second: TimeRange;
    readonly others: TimeRange;
  };
  readonly attackers: readonly number[];
  readonly attackGap: { readonly onFoot: number; readonly onKuma: number };
  readonly spread: number;
  readonly matesGap: number; // distance packmates never stand inside
  readonly flee: number;
  readonly guardFlee: number;
  readonly guardCounts: readonly number[];
  readonly sentryRegion: number;
}

export interface WolfDenConfig {
  readonly region: number;
  readonly x: number;
  readonly z: number;
  readonly from: readonly { readonly pack: number; readonly mate: number }[];
}

export interface WildWolvesConfig {
  readonly streaming: {
    readonly activeRadius: number;
    readonly animationRadius: number;
    readonly keepMargin: number;
    readonly switchMargin: number;
    readonly spawnClear: number;
  };
  readonly homeRadius: number;
  readonly patrolPoints: number;
  readonly leashRadius: number;
  readonly restTime: TimeRange;
  readonly walkSpeed: number;
  readonly senseRadius: number;
  readonly alertAt: number;
  readonly engageAt: number;
  readonly awareGain: number;
  readonly awareDecay: number;
  readonly roarChance: number;
  readonly engageNear: number;
  readonly loseRadius: number;
  readonly lostTime: number;
  readonly baitTime: number;
  readonly baitRadius: number;
  readonly sightBlocked: number;
  readonly night: { readonly sense: number; readonly gain: number };
  readonly boldRange: number;
  readonly temper: { readonly speed: number; readonly ring: number };
  readonly slyFeint: number;
  readonly slyDodge: number;
  readonly repath: number;
  readonly stalkSpeed: number;
  readonly creepSpeed: number;
  readonly howlFrom: number;
  readonly chaseSpeed: number;
  readonly stalkFlank: TimeRange;
  readonly circleRadius: TimeRange;
  readonly circleSpeed: number;
  readonly circleTime: TimeRange;
  readonly pauseChance: number;
  readonly watchChance: number;
  readonly counterChance: { readonly dodge: number; readonly flinch: number };
  readonly feintChance: number;
  readonly reRushChance: number;
  readonly windupSpeed: number;
  readonly windupJitter: TimeRange;
  readonly runBite: {
    readonly fleeSpeed: number;
    readonly tell: number;
    readonly lungeScale: number;
  };
  readonly shotPunish: number;
  readonly weave: number;
  readonly pressure: { readonly perAttack: number; readonly max: number }; // circle time lost per attack made
  readonly fakeWindup: number; // chance a standing windup never lunges
  readonly doubleLunge: number;
  readonly quickTell: number;
  readonly nearMiss: {
    readonly radius: number;
    readonly startle: number;
    readonly pressure: number; // attacks' worth of pressure added
  };
  readonly shore: {
    readonly time: number;
    readonly pace: number;
    readonly hold: TimeRange;
  };
  readonly prey: {
    readonly range: number;
    readonly inyoFar: number;
    readonly fear: number;
    readonly stalkFrom: number;
    readonly catch: number;
    readonly giveUp: number;
    readonly eatTime: TimeRange;
    readonly cooldown: TimeRange;
    readonly senseChase: number;
    readonly senseEat: number;
  };
  readonly pack: WolfPackConfig;
  readonly sentry: {
    readonly chest: string;
    readonly homeRadius: number;
    readonly leashRadius: number;
    readonly senseRadius: number;
  };
  readonly dens: readonly WolfDenConfig[];
  readonly denSpots: readonly (readonly [number, number])[];
  readonly rushSpeed: number;
  readonly lungeFrom: number;
  readonly lungeMax: number;
  readonly hitReach: number;
  readonly damage: number; // hearts per bite
  readonly kiroDamage: number; // Kiro's hp per bite
  readonly kiroReach: number; // added to the bite reach on Kiro, a wolf is a longer mark
  readonly kiroGap: number;
  readonly kiroBites: number;
  readonly chips: {
    readonly share: number;
    readonly most: number;
    readonly least: number;
  };
  readonly shoveEase: number;
  readonly breakFree: {
    readonly evade: {
      readonly onFoot: readonly number[];
      readonly onKuma: number;
      readonly within: number;
    };
    readonly cuts: number;
    readonly within: number;
    readonly stagger: number;
    readonly time: number;
    readonly speed: number;
    readonly rise: number;
    readonly afterBite: readonly number[];
    readonly heavyHits: number;
  };
  readonly toss: {
    readonly time: number;
    readonly rise: number;
    readonly landKeep: number;
    readonly fallScale: number;
    readonly standScale: number;
  };
  readonly kiroPin: {
    readonly time: number;
    readonly breakBite: number;
    readonly struggle: number;
  };
  readonly backStep: number;
  readonly backStepTime: number;
  readonly minGap: number;
  readonly avoidPadding: number;
  readonly turn: {
    readonly turnRate: number;
    readonly turnGain: number;
    readonly turnAccel: number;
    readonly headingSmooth: number;
    readonly faceScale: number;
    readonly dodgeScale: number;
  };
  readonly scared: {
    readonly tooClose: number;
    readonly letGo: number;
    readonly headStart: number;
    readonly patience: number;
    readonly leashShare: number;
  };
  readonly retreatHp: number;
  readonly retreatChance: number;
  readonly retreatDistance: TimeRange;
  readonly regroupTime: TimeRange;
  readonly hp: number;
  readonly leapBonus: number;
  readonly sureNotice: { readonly within: number; readonly gain: number };
  readonly cleanKillRange: number;
  readonly grazeAngry: number;
  readonly grazeFlinchGap: number;
  readonly dodgeAimTime: number;
  readonly dodgeSpeed: number;
  readonly dodgeTime: number;
  readonly dodgeCooldown: TimeRange;
  readonly dodgeChance: number;
  readonly dodgeRest: { readonly time: number; readonly keep: number };
  readonly aimRadius: number;
  readonly lead: {
    readonly within: number;
    readonly radius: number;
    readonly time: number;
  };
  readonly corpseTime: number;
  readonly fadeTime: number;
  readonly lootFadeTime: number;
  readonly resumeHold: number;
  readonly respawnTime: number;
  readonly respawnMinDistance: number;
  readonly waitHours: number;
  readonly getUpSpeed: number;
  readonly collectRadius: number;
  readonly limbLift: number;
  readonly lieFastScale: number;
  readonly bleedForward: number;
  readonly flinchLostDistance: number;
  readonly sizeJitter: number; // share a respawned wolf's length varies by
  readonly maxDelta: number;
}

export interface WolvesConfig {
  readonly length: number;
  readonly irisColor: number;
  readonly eyeGlow: { readonly day: number; readonly night: number };
  readonly edgeColor: number;
  readonly roughness: number;
  readonly eyeRoughness: number;
  readonly clipSpeed: WolfClipSpeeds;
  readonly clipSpeedLength: number;
  readonly bend: TurnBendConfig;
  readonly paws: WolfPawConfig;
  readonly uphill: number;
  readonly uphillFloor: number;
  readonly downhill: number; // speed gained per unit of grade going down
  readonly downhillCap: number;
  readonly wild: WildWolvesConfig;
}

export interface WolfPaw {
  readonly bone: string;
  readonly local: THREE.Vector3;
  readonly standing: number; // pad height in Idle, model units
  readonly length: number; // model units
  readonly width: number;
}

export interface WolfContact {
  readonly bone: THREE.Object3D;
  readonly depth: number;
}

export interface WolfLookUniforms {
  readonly uIris: THREE.IUniform<THREE.Color>;
  readonly uGlow: THREE.IUniform<number>;
  readonly uCutOn: THREE.IUniform<number>;
  readonly uCutY: THREE.IUniform<number>;
  readonly uCutDirection: THREE.IUniform<number>;
  readonly uEdge: THREE.IUniform<THREE.Color>;
  readonly uFlash: THREE.IUniform<number>;
}

export interface WolfPlayOptions {
  readonly loop?: boolean;
  readonly fade?: number;
  readonly timeScale?: number;
  readonly restart?: boolean;
  readonly from?: number; // share of the clip it starts at
  readonly isSilent?: boolean;
}

export interface WolfPawSink {
  near(x: number, z: number): boolean;
  paw(
    x: number,
    z: number,
    heading: number,
    length: number,
    width: number,
    gait: number,
    depth: number,
  ): void;
}

export interface WolfBodyHit {
  distance: number;
  readonly point: THREE.Vector3;
  bone: number; // skeleton index carrying most of the hit triangle's weight
}

export interface WolfPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly pitch: number;
  readonly roll: number;
  readonly lift: number;
  readonly sizeScale: number;
  readonly coat: WolfCoat;
}

export interface WolfSpotSave {
  readonly index: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly coat: WolfCoat;
  readonly size: number;
}

export interface WolfDownedSave extends WolfSpotSave {
  readonly at: number;
}

export interface WolfFightSave extends WolfSpotSave {
  readonly mountHits: number; // health lost
  readonly chips: number;
  readonly kiroHits: number;
}

export interface WolvesSave {
  readonly downed: readonly WolfDownedSave[];
  readonly fights: readonly WolfFightSave[]; // wolves hunting when saved
}

export interface WolfPack {
  readonly index: number;
  region: number;
  homeX: number;
  homeZ: number;
  readonly isGuard: boolean;
  readonly isSentry: boolean; // the lone wolf at the bow chest, stays near its spot
  readonly isDen: boolean; // home of shrine guards whose shrine is complete
  readonly members: Wolf[];
  isHunting: boolean;
  startCount: number;
  attacker: Wolf | null;
  kiroAttacker: Wolf | null;
  leader: Wolf | null; // the first to notice her, it does the howling
  voiceTime: number; // left until another howl or roar, so only one is heard at a time
  attackGap: number;
  isBroken: boolean;
}

export interface Wolf {
  readonly index: number;
  pack: WolfPack; // a shrine guard joins a den once its shrine is complete
  mate: number; // place in the pack, 0 is the lead while alive
  readonly isExtra: boolean; // a guard or a Blue region wolf, hidden until its condition is met
  region: number;
  readonly clock: StateClock<WolfState>;
  readonly agent: SteerAgent;
  readonly path: NavPath;
  readonly patrol: { x: number; z: number }[];
  readonly bold: number;
  readonly sly: number;
  rig: WolfRig | null;
  homeX: number;
  homeZ: number;
  isHomeReady: boolean;
  patrolIndex: number;
  x: number;
  y: number;
  z: number;
  pitch: number;
  roll: number;
  lift: number;
  speed: number;
  yawVelocity: number;
  headingX: number;
  headingZ: number;
  velocityX: number;
  velocityZ: number;
  isWalking: boolean;
  paceScale: number;
  timer: number;
  hp: number;
  generation: number;
  isShown: boolean;
  animationTime: number;
  aware: number; // 0 to 1.2
  angry: number;
  calm: number;
  lostTime: number; // time without a route
  holdTime: number;
  flank: number; // 1 or -1
  flankAngle: number;
  circleDirection: number; // 1 or -1
  ringRadius: number;
  ringGoal: number;
  ringGoalTime: number;
  beatTime: number;
  flipCooldown: number;
  isFeint: boolean;
  hasRetreated: boolean;
  retreatX: number;
  retreatZ: number;
  lungeYaw: number;
  lungeSpeed: number;
  dodgeTime: number;
  dodgeRest: number; // time left standing after a dodge
  dodgeCooldown: number;
  dodgeYaw: number;
  aimTime: number;
  attacks: number;
  isRunBite: boolean;
  grazeTime: number;
  isGrazed: boolean; // carries arrows that cost no hp
  baitTime: number;
  sees: boolean;
  isFake: boolean; // this windup never lunges
  isDoubled: boolean;
  isReRush: boolean;
  isCountering: boolean; // from breaking free of her cuts until its bite is over
  staggers: number; // cuts in a row that staggered it
  staggerTime: number; // left for the next cut to count as in a row
  lockTime: number;
  shoreHold: number;
  shoreTime: number;
  shoreSide: number; // 1 or -1
  prey: WolfPrey | null;
  hunger: number;
  desiredSpeed: number;
  desiredYaw: number;
  isFacing: boolean;
  turnScale: number;
  isBlocked: boolean;
  pathTime: number;
  pathIndex: number;
  goalX: number;
  goalZ: number;
  routeOk: boolean;
  stuckTime: number;
  hasStuckFlip: boolean;
  lastX: number;
  lastZ: number;
  noticeTime: number; // left before it looks up after the leader
  joinTime: number; // time before it joins the pack's hunt, below 0 when not waiting
  fleeTime: number;
  isLooted: boolean;
  fadeDuration: number;
  lieTime: number;
  isLying: boolean;
  isRising: boolean; // getting up again after nobody tamed it
  isSpawnHeld: boolean; // empty until Inyo walks off her start
  pool: BloodPool | null;
  downedAt: number;
  isOnKiro: boolean; // or on Kuma, while he holds it
  kiroHits: number;
  pinTime: number;
  chips: number;
  lastBlow: number; // id of the last attack that hit it
  shoveX: number;
  shoveZ: number;
  air: number; // height above the ground while thrown or jumping
  airTime: number; // until it lands
  airSpan: number;
  airRise: number;
  isTossed: boolean; // from the throw until it is back on its feet
}

export interface WolfInit {
  readonly index: number;
  readonly pack: WolfPack;
  readonly mate: number;
  readonly isExtra: boolean;
  readonly region: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly side: number;
  readonly bold: number;
  readonly sly: number;
  readonly flank: number;
  readonly circleDirection: number;
  readonly shoreSide: number;
  readonly hunger: number;
  readonly rig: WolfRig | null;
}

export interface WolfQuarry {
  x: number;
  y: number;
  z: number;
  region: number;
  isPresent: boolean;
  isReachable: boolean;
  isDowned: boolean;
  speed: number;
  velocityX: number;
  velocityZ: number;
  facing: number;
  facingSlow: number; // eased copy for planning
  facingX: number;
  facingZ: number;
}

export interface WolfSenses extends WolfQuarry {
  previousX: number;
  previousZ: number;
  night: number;
  shot: boolean;
  impact: boolean;
  impactX: number;
  impactZ: number;
  aimed: (wolf: Wolf) => boolean;
}

export interface WolfPrey {
  readonly index: number;
  readonly x: number;
  readonly z: number;
}

export interface WolfPreySource {
  nearestLive(
    x: number,
    z: number,
    radius: number,
    region: number,
  ): WolfPrey | null;
  isLive(prey: WolfPrey): boolean;
  isFleeing(prey: WolfPrey): boolean;
  killBy(prey: WolfPrey): void;
  consume(prey: WolfPrey): void;
  setPredator(x: number, z: number, radius: number): void;
  clearPredator(): void;
}

export interface WolfTarget {
  readonly position: THREE.Vector3;
  readonly facing: number;
  readonly isDowned: boolean;
  readonly isInBoat: boolean;
  readonly isGliding: boolean;
  readonly isSwimming: boolean;
  takeHit(damage: number, fromX: number, fromZ: number): boolean;
}

export interface WolfShield {
  readonly halfLength: number;
  readonly gap: number;
  takeBite(): boolean; // false once he is knocked down, so the bite reaches Inyo
}

export interface FoeSpot {
  readonly x: number;
  readonly z: number;
}

export interface FoeAim {
  readonly within: number;
  readonly arc: number;
  readonly close: number;
  readonly keep: number;
  readonly heightGap: number;
}

export interface FoeLock {
  readonly within: number; // up to here the next attack lands
  readonly keep: number; // how much farther before the lock lets go, so it does not flicker
}

export interface FoeLook extends FoeSpot {
  readonly y: number;
  readonly heading: number | null; // where the player steers, null when standing
  readonly last: FoeSpot | null;
}

export interface WolfBlow {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
  readonly yaw: number;
  readonly shove: number;
  readonly isToss: boolean;
  readonly hits: number; // health it takes
  readonly isHarmless?: boolean; // knocks an enemy back in full but takes no health
  readonly sound: SoundName; // heard when it lands
}

export interface WolfWound {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly sound: SoundName;
}

export interface WolvesSetup {
  readonly scene: THREE.Scene;
  readonly heightField: HeightField;
  readonly navGrid: NavGrid;
  readonly placement: PlacementSet;
  readonly model: GLTF;
  readonly kiroClips: GLTF;
  readonly brown: THREE.Texture;
  readonly grey: THREE.Texture;
  readonly target: WolfTarget;
  readonly shield: () => WolfShield | null; // the pet Inyo rides, when it fights
  readonly prey: WolfPreySource;
  readonly snowLift: SnowLift;
  readonly bloodPools: BloodPoolSpawner;
  readonly sound: SoundPlayer;
  readonly camera: THREE.Camera;
  readonly cooldowns: Readonly<Record<string, number>>;
  readonly waterLevel: number;
  readonly hour: () => number;
  readonly gameHours: () => number; // days times 24 plus the hour
  readonly sunrise: number; // h
  readonly sunset: number; // h
  readonly isAiming: () => boolean;
  readonly pawSink: WolfPawSink;
  readonly attachFog: (root: THREE.Object3D) => void;
  readonly isKiroTamed: boolean;
  readonly isGuarded: (region: number) => boolean;
  readonly isSentryOut: () => boolean; // until it is beaten once, while it keeps the bow chest shut
  readonly kiroCoat: WolfCoat | null;
  readonly downed: readonly WolfDownedSave[];
  readonly fights: readonly WolfFightSave[];
  readonly isPlaying: () => boolean; // false behind the title screen, where a saved fight waits
}

export interface WolfCompanion {
  readonly body: Wolf; // moved by the same body code as the wild wolves
  readonly isOut: boolean;
  readonly isTargetable: boolean;
  takeBite(damage: number): boolean;
}

export interface WolfHolder {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly facingX: number;
  readonly facingZ: number;
  readonly yaw: number;
  readonly speed: number;
  readonly shield: WolfShield;
}

export interface PetLure {
  readonly kuma: WolfHolder | null; // while he is the one who holds a wolf
  isPulled(foe: FoeSpot): boolean;
}

export interface WolvesEvents {
  bit: undefined;
  meatPicked: undefined;
  downed: undefined;
  sentryBeaten: undefined;
  mauled: WolfWound;
}
