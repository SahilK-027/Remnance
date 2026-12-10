import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { WOLF_STATE } from '../Config/wolves';
import type WolfRig from '../Game/Entities/Wolves/WolfRig';
import type NavGrid from '../Game/Sim/Navigation/NavGrid';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { TimeRange, TurnBendConfig } from './animals';
import type { SoundPlayer } from './audio';
import type { BloodPool, BloodPoolSpawner } from './blood';
import type { NavPath, SteerAgent } from './navigation';
import type { PlacementSet } from './placement';
import type { StateClock } from './stateMachine';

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
  readonly radius: number; // m from Inyo inside which wolves track their feet
  readonly band: number; // m above standing height that still counts as on the ground
  readonly swing: number; // m/s backward relative to the body that counts as stance
  readonly size: number; // print size times the paw measured from the mesh
  readonly minSpeed: number; // m/s, shuffling on the spot leaves no prints
  readonly depthWalk: number;
  readonly depthRun: number;
  readonly referenceLength: number; // m, the wolf length the metres above are for
}

export interface WolfPackConfig {
  readonly offset: number; // m packmates keep behind and beside the lead while roaming
  readonly join: TimeRange; // s before a packmate joins the hunt the lead started
  readonly attackGap: number; // s between two attacks on Inyo
  readonly spread: number; // m, two circling packmates closer than this split round the ring
  readonly matesGap: number; // m packmates never stand inside
  readonly flee: number; // chance the rest run home once half the pack is down
  readonly guardFlee: number; // the same for a shrine guard pack
  readonly guardShrines: readonly number[]; // places in the unlock order whose shrine is guarded while asleep, 0 first
  readonly kiroShare: number; // times a wolf's pull to Kiro while a packmate is already on him
}

export interface WildWolvesConfig {
  readonly streaming: {
    readonly activeRadius: number; // m, the nearest pack inside this is on screen
    readonly animationRadius: number; // m, mixers past this tick every other frame
    readonly keepMargin: number; // m past the active radius a busy pack stays on screen
    readonly switchMargin: number; // m the pack on screen is favoured by when picking
    readonly spawnClear: number; // m, dens this near Inyo's start stay empty until she walks off
  };
  readonly homeRadius: number; // m patrol radius round home
  readonly patrolPoints: number;
  readonly leashRadius: number; // m from home the hunt gives up at
  readonly restTime: TimeRange; // s idle, looking round or sniffing at a waypoint
  readonly walkSpeed: number; // m/s
  readonly senseRadius: number; // m it can start to notice Inyo within
  readonly alertAt: number; // awareness it stops and watches at
  readonly engageAt: number; // awareness it commits at
  readonly awareGain: number; // per s at point blank
  readonly awareDecay: number; // per s
  readonly roarChance: number;
  readonly engageNear: number; // m, an alert wolf this close commits at once
  readonly loseRadius: number; // m it loses interest at, unless shot at
  readonly lostTime: number; // s with no route to Inyo before it gives up
  readonly baitTime: number; // s after giving up for want of a route that it comes straight back
  readonly baitRadius: number; // m
  readonly sightBlocked: number; // times the awareness gain with no clear line beyond 10 m
  readonly night: { readonly sense: number; readonly gain: number }; // times the sense radius and gain at full night
  readonly boldRange: number;
  readonly slyFeint: number;
  readonly slyDodge: number;
  readonly repath: number; // s between path refreshes
  readonly stalkSpeed: number; // m/s
  readonly chaseSpeed: number; // m/s
  readonly stalkFlank: TimeRange; // rad off Inyo's facing it comes in from
  readonly circleRadius: TimeRange; // m
  readonly circleSpeed: number; // m/s
  readonly circleTime: TimeRange; // s circling before it attacks
  readonly pauseChance: number; // per circle beat
  readonly feintChance: number;
  readonly reRushChance: number;
  readonly windupSpeed: number; // AttackStart time scale
  readonly windupJitter: TimeRange; // times the windup speed per attack
  readonly runBite: {
    readonly fleeSpeed: number; // m/s away from it that counts as fleeing
    readonly closing: number; // m/s faster than her
    readonly tell: number; // s
    readonly lungeScale: number; // times the longest lunge
  };
  readonly shotPunish: number; // chance a loosed arrow that missed sets off the rush at once
  readonly evadeSpeed: number; // times the circle speed under her drawn bow
  readonly weave: number; // m side to side on a rush into her drawn bow
  readonly pressure: { readonly perAttack: number; readonly max: number }; // circle time lost per attack made
  readonly fakeWindup: number; // chance a standing windup never lunges
  readonly doubleLunge: number; // chance of a second lunge after a miss
  readonly quickTell: number; // s windup of that second lunge
  readonly nearMiss: {
    readonly radius: number; // m an arrow lands within to make it jink
    readonly startle: number; // m an arrow lands within to startle a calm wolf
    readonly pressure: number; // attacks' worth of pressure added
  };
  readonly shore: {
    readonly time: number; // s it paces the edge before it gives up
    readonly pace: number; // m to each side of her line
    readonly hold: TimeRange; // s staring per stop
  };
  readonly prey: {
    readonly range: number; // m from the wolf
    readonly inyoFar: number; // m, Inyo nearer than this and it does not go hunting
    readonly fear: number; // m rabbits bolt from it at
    readonly stalkFrom: number; // m it creeps from
    readonly catch: number; // m
    readonly giveUp: number; // s chasing
    readonly eatTime: TimeRange; // s
    readonly cooldown: TimeRange; // s before it hunts again
    readonly senseChase: number; // times the awareness gain while chasing
    readonly senseEat: number; // times the awareness gain while eating
  };
  readonly pack: WolfPackConfig;
  readonly rushSpeed: number; // m/s
  readonly lungeFrom: number; // m it winds up from
  readonly lungeMax: number; // m covered by the lunge
  readonly hitReach: number; // m from the muzzle to Inyo at the end of the lunge
  readonly damage: number; // hearts per bite
  readonly kiroDamage: number; // Kiro's hp per bite
  readonly kiroReach: number; // m added to the bite reach on Kiro, a wolf is a longer mark
  readonly kiroGap: number; // m a wild wolf keeps out of Kiro, times its size
  readonly kiroBites: number; // Kiro's bites that pin it
  readonly kiroPin: {
    readonly time: number; // s held down
    readonly breakBite: number; // Kiro's hp lost when it tears free
    readonly struggle: number; // Flinch time scale while held
  };
  readonly retarget: number; // s it sticks with Inyo or Kiro before it may turn on the other
  readonly backStep: number; // m
  readonly backStepTime: number; // s the backstep travels over
  readonly minGap: number; // m it keeps out of Inyo
  readonly avoidPadding: number; // m added round Inyo for steering
  readonly turn: {
    readonly turnRate: number; // rad/s
    readonly turnGain: number; // rad/s per rad off heading
    readonly turnAccel: number; // rad/s²
    readonly headingSmooth: number; // s
    readonly faceScale: number; // times the turn rate while turning on the spot
    readonly dodgeScale: number; // times the turn rate while jinking
  };
  readonly retreatHp: number;
  readonly retreatChance: number;
  readonly retreatDistance: TimeRange; // m from Inyo
  readonly regroupTime: TimeRange; // s watching before it comes back
  readonly hp: number;
  readonly cleanKillRange: number; // m, a hit only downs a hunting wolf this close
  readonly grazeAngry: number; // s it hunts her past the lose radius after a graze
  readonly grazeFlinchGap: number; // s a second graze does not stagger it
  readonly dodgeAimTime: number; // s her aim holds on it before it jinks
  readonly dodgeSpeed: number; // m/s
  readonly dodgeTime: number; // s
  readonly dodgeCooldown: TimeRange; // s
  readonly dodgeChance: number;
  readonly aimRadius: number; // m the aim line passes the chest within to count as aimed at
  readonly corpseTime: number; // s a dead wolf lies before it fades
  readonly fadeTime: number; // s
  readonly lootFadeTime: number; // s the fade lasts after Inyo takes the meat
  readonly respawnTime: number; // s
  readonly respawnMinDistance: number; // m Inyo must be from home
  readonly waitHours: number; // game hours the downed tameable wolf lives on
  readonly collectRadius: number; // m
  readonly limbLift: number; // m a paw or nose on a bump may hold a body up
  readonly lieFastScale: number; // LieDown time scale for a wounded wolf
  readonly bleedForward: number; // share of the length ahead of the hips the pool sits
  readonly flinchLostDistance: number; // m, a flinched wolf further than this stalks again
  readonly sizeJitter: number; // share a respawned wolf's length varies by
  readonly maxDelta: number; // s
}

export interface WolvesConfig {
  readonly length: number; // m nose to tail, measured in Idle
  readonly irisColor: number;
  readonly eyeGlow: { readonly day: number; readonly night: number };
  readonly edgeColor: number; // warm light of the body glow and dissolve edge
  readonly roughness: number;
  readonly eyeRoughness: number;
  readonly clipSpeed: WolfClipSpeeds; // m/s at time scale 1 for a wolf of clipSpeedLength
  readonly clipSpeedLength: number; // m
  readonly bend: TurnBendConfig;
  readonly paws: WolfPawConfig;
  readonly uphill: number; // speed lost per unit of grade climbing
  readonly uphillFloor: number; // share of flat speed kept at worst
  readonly downhill: number; // speed gained per unit of grade going down
  readonly downhillCap: number;
  readonly wild: WildWolvesConfig;
}

export interface WolfPaw {
  readonly bone: string;
  readonly local: THREE.Vector3; // pad centre in bone space
  readonly standing: number; // pad height in Idle, model units
  readonly length: number; // model units
  readonly width: number; // model units
}

export interface WolfContact {
  readonly bone: THREE.Object3D;
  readonly depth: number; // m from the bone down to the skin under it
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
  readonly fade?: number; // s
  readonly timeScale?: number;
  readonly restart?: boolean;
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

export interface WolfDownedSave {
  readonly index: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly coat: WolfCoat;
  readonly size: number; // times the template length
  readonly at: number; // game hour it went down
}

export interface WolfPack {
  readonly index: number;
  region: number;
  homeX: number;
  homeZ: number;
  readonly isGuard: boolean;
  readonly members: Wolf[];
  isHunting: boolean;
  startCount: number; // living members when the hunt began
  attacker: Wolf | null; // holds the token to attack Inyo
  kiroAttacker: Wolf | null; // holds the token to attack Kiro
  attackGap: number; // s before the next may attack
  isBroken: boolean; // half the pack went down this hunt
}

export interface Wolf {
  readonly index: number;
  readonly pack: WolfPack;
  readonly mate: number; // place in the pack, 0 is the lead while alive
  readonly isExtra: boolean; // a packmate or guard, only out when packs are
  region: number;
  readonly clock: StateClock<WolfState>;
  readonly agent: SteerAgent; // position, yaw and slip side for steering
  readonly path: NavPath;
  readonly patrol: { x: number; z: number }[];
  readonly bold: number; // 0 to 1, attacks sooner and roars more
  readonly sly: number; // 0 to 1, feints and dodges more
  rig: WolfRig | null;
  homeX: number;
  homeZ: number;
  isHomeReady: boolean; // home snapped to the nav grid and patrol built
  patrolIndex: number;
  x: number;
  y: number;
  z: number;
  pitch: number;
  roll: number;
  lift: number; // m a lying body is raised to rest on the ground
  speed: number; // m/s
  yawVelocity: number; // rad/s
  headingX: number;
  headingZ: number;
  velocityX: number; // m/s this frame
  velocityZ: number;
  isWalking: boolean;
  paceScale: number;
  timer: number; // s, state-specific
  hp: number;
  generation: number; // bumps when its arrows should drop
  isShown: boolean;
  animationTime: number; // s saved up for the mixer
  aware: number; // 0 to 1.2
  angry: number; // s left of hunting past the lose radius
  calm: number; // s before it can notice Inyo again
  lostTime: number; // s without a route
  holdTime: number; // s standing facing Inyo
  flank: number; // 1 or -1
  flankAngle: number; // rad
  circleDirection: number; // 1 or -1
  ringRadius: number; // m
  ringGoal: number; // m
  ringGoalTime: number; // s
  beatTime: number; // s to the next circle beat
  flipCooldown: number; // s
  isFeint: boolean;
  hasRetreated: boolean;
  retreatX: number;
  retreatZ: number;
  lungeYaw: number;
  lungeSpeed: number; // m/s
  dodgeTime: number; // s left of the jink
  dodgeCooldown: number; // s
  dodgeYaw: number;
  aimTime: number; // s her aim has held on it
  attacks: number; // lunges this fight, pressure builds
  isRunBite: boolean;
  grazeTime: number; // s the graze window lasts
  isGrazed: boolean; // carries arrows that cost no hp
  baitTime: number; // s it remembers she slipped out of reach
  sees: boolean; // clear line to Inyo
  isFake: boolean; // this windup never lunges
  isDoubled: boolean; // made its second lunge this attack
  isReRush: boolean; // straight back in after the backstep
  lockTime: number; // s before the lunge the aim locks
  shoreHold: number; // s left staring at the edge
  shoreTime: number; // s on this leg of pacing
  shoreSide: number; // 1 or -1
  prey: WolfPrey | null; // the rabbit it is after or eating
  hunger: number; // s before it next thinks of hunting
  desiredSpeed: number; // m/s
  desiredYaw: number;
  isFacing: boolean; // turning on the spot to the desired yaw
  turnScale: number;
  isBlocked: boolean;
  pathTime: number; // s to the next path refresh
  pathIndex: number; // waypoint it is heading for
  goalX: number;
  goalZ: number;
  routeOk: boolean;
  stuckTime: number; // s
  hasStuckFlip: boolean;
  lastX: number;
  lastZ: number;
  joinTime: number; // s before it joins the pack's hunt, below 0 when not waiting
  fleeTime: number; // s left running home
  isLooted: boolean;
  fadeDuration: number; // s
  lieTime: number; // s of LieDown left
  isLying: boolean; // on the lie clips, which rest on their own root
  isSpawnHeld: boolean; // empty until Inyo walks off her start
  pool: BloodPool | null; // under the body
  downedAt: number; // game hour it went down, the tameable one
  isOnKiro: boolean; // fighting Kiro, not Inyo
  targetTime: number; // s on the current target
  kiroHits: number; // Kiro's bites taken, the last one pins it
  pinTime: number; // s left held down by Kiro
  kiroBitTime: number; // s since Kiro last hurt it, while above 0
}

export interface WolfInit {
  readonly index: number;
  readonly pack: WolfPack;
  readonly mate: number;
  readonly isExtra: boolean;
  readonly region: number;
  readonly x: number; // m, also its home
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
  speed: number; // m/s, eased
  velocityX: number;
  velocityZ: number;
  facing: number; // rad
  facingSlow: number; // rad, eased copy for planning
  facingX: number;
  facingZ: number;
}

export interface WolfSenses extends WolfQuarry {
  previousX: number;
  previousZ: number;
  night: number; // 0 by day to 1 at night
  shot: boolean; // she loosed an arrow this frame
  impact: boolean; // an arrow landed this frame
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
  readonly facing: number; // rad
  readonly isDowned: boolean;
  readonly isInBoat: boolean;
  readonly isGliding: boolean;
  readonly isSwimming: boolean;
  takeHit(damage: number, fromX: number, fromZ: number): boolean;
}

export interface WolvesSetup {
  readonly scene: THREE.Scene;
  readonly heightField: HeightField;
  readonly navGrid: NavGrid;
  readonly placement: PlacementSet;
  readonly model: GLTF;
  readonly kiroClips: GLTF; // lying, getting up, howl and warp clips
  readonly brown: THREE.Texture;
  readonly grey: THREE.Texture;
  readonly target: WolfTarget;
  readonly prey: WolfPreySource;
  readonly bloodPools: BloodPoolSpawner;
  readonly sound: SoundPlayer;
  readonly camera: THREE.Camera;
  readonly cooldowns: Readonly<Record<string, number>>;
  readonly waterLevel: number; // m
  readonly hour: () => number;
  readonly gameHours: () => number; // days times 24 plus the hour
  readonly sunrise: number; // h
  readonly sunset: number; // h
  readonly isAiming: () => boolean;
  readonly pawSink: WolfPawSink;
  readonly attachFog: (root: THREE.Object3D) => void; // rigs built after load need the fog uniforms too
  readonly isKiroTamed: boolean;
  readonly isGuarded: (region: number) => boolean; // that region's shrine is guarded right now
  readonly kiroCoat: WolfCoat | null;
  readonly downed: WolfDownedSave | null; // the tameable wolf lying where it fell
}

export interface WolfCompanion {
  readonly body: Wolf; // moved by the same body code as the wild wolves
  readonly isOut: boolean;
  readonly isTargetable: boolean; // on his feet, not warping or worn out
  readonly fighting: Wolf | null;
  takeHit(damage: number): boolean;
}

export interface WolvesEvents {
  bit: undefined;
  meatPicked: undefined;
  downed: undefined; // the tameable wolf went down
}
