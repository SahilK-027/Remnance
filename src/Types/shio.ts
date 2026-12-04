import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Koi from '../Game/Entities/Koi/Koi';
import type NavGrid from '../Game/Sim/Navigation/NavGrid';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { TimeRange, TurnBendConfig } from './animals';

export type ShioClip =
  | 'idle'
  | 'excited'
  | 'eat'
  | 'run'
  | 'sitDown'
  | 'sitIdle'
  | 'sitUp'
  | 'swim'
  | 'dive';
export type ShioMovingClip = 'run' | 'swim' | 'dive';

export interface ShioConfig {
  readonly length: number; // m nose to tail tip
  readonly furBrightness: number; // colour multiplier on the texture
  readonly bend: TurnBendConfig;
  readonly clipSpeed: Readonly<Record<ShioMovingClip, number>>; // body lengths per second at time scale 1
  readonly maxTimeScale: Readonly<Record<ShioMovingClip, number>>; // past this the feet slide
  readonly wanderSpeed: number; // m/s to a spot to nose about
  readonly slotSide: number; // m to Inyo's left
  readonly slotBack: number; // m behind her, never ahead
  readonly headingFollow: number; // 1/s his line follows hers
  readonly slotTurnRate: number; // rad/s her facing is followed at for his slot
  readonly startSpeed: number; // m/s she moves faster than this and he sets off
  readonly startDistance: number; // m off his slot before he sets off while she stands
  readonly stopDistance: number; // m from the slot to settle
  readonly nearDistance: number; // m from her close enough to stand
  readonly catchUp: number; // m/s extra per m off his slot
  readonly maxSpeed: number; // m/s
  readonly minGap: number; // m, never closer to Inyo
  readonly headingSmooth: number; // s
  readonly turnGain: number; // rad/s of turn per rad off the heading
  readonly turnRate: number; // rad/s
  readonly turnAccel: number; // rad/s²
  readonly acceleration: number; // m/s²
  readonly deceleration: number; // m/s²
  readonly rateEase: number; // 1/s clip rate smoothing
  readonly pivotFrom: number; // rad off Inyo before his body comes round
  readonly pivotRate: number; // rad/s
  readonly pivotAccel: number; // rad/s²
  readonly turnWalk: number; // m/s forward while coming round, never a spin
  readonly dive: {
    readonly angle: number; // rad below horizontal at most
    readonly rate: number; // m/s down or up at most
    readonly minSpeed: number; // m/s the slope is measured against in place
    readonly pitchEase: number; // 1/s
  };
  readonly fastSwim: {
    readonly above: number; // m/s Inyo swims faster than this and he slips under
    readonly boost: number; // times her pace
    readonly depth: number; // m
  };
  readonly warpDistance: number; // m, further just after a glide and he reappears beside her
  readonly farWarp: number; // m
  readonly afterGlide: number; // s
  readonly swimDepth: number; // m of water under him before he swims
  readonly surfaceSink: number; // m of body under the waterline swimming
  readonly errands: {
    readonly every: TimeRange; // s standing before the next
    readonly range: TimeRange; // m from Inyo
    readonly sniffTime: TimeRange; // s nose down
  };
  readonly sitAfter: number; // s standing before he sits
  readonly hunt: {
    readonly range: number; // m from Inyo a koi can be marked
    readonly scanEvery: number; // s
    readonly speed: number; // m/s
    readonly minDepth: number; // m, he dives to the koi's depth inside this range
    readonly maxDepth: number;
    readonly catchDistance: number; // m mouth to koi
    readonly dive: ShioSlope; // chasing
    readonly rise: ShioSlope; // after the catch
    readonly mouth: { readonly forward: number; readonly down: number }; // m from the head bone
    readonly dropDistance: number; // m from Inyo he puts it down
    readonly bringGiveUp: number; // s carrying before he drops it where he is
    readonly giveUp: number; // s without a catch
    readonly dropGap: number; // m his body keeps off a koi he put down until it is collected
    readonly backOff: number; // m/s he steps back off it
    readonly after: number; // s standing with it put down
    readonly bringPace: number; // times Inyo's pace he brings it back at least
    readonly wriggle: {
      readonly rate: number; // rad/s
      readonly roll: number; // rad
      readonly yaw: number; // share of the roll turned into yaw
    };
  };
  readonly nav: {
    readonly minIsland: number; // cells, smaller patches of open ground are pockets he never stands in
    readonly slotSnap: number; // m round a blocked slot an open spot is sought
    readonly herSnap: number; // m round Inyo an open spot is sought
    readonly herStand: number; // m round Inyo her patch is sought when her own cell is not open
    readonly onGround: number; // m over ground or water she counts as off the ground
    readonly holdMoved: number; // m she moves in the air before his waiting spot is sought again
    readonly stuckFrom: number; // s stuck that counts as blocked
    readonly settleBlocked: number; // s blocked before he gives up on the goal and stands
    readonly settleMoved: number; // m the goal moves before a settled Shio sets off again
    readonly settleWithin: number; // m from her, further he keeps trying
    readonly otherRegion: number; // m apart before her region change sends him across
    readonly offGridMin: number; // s off the grid before he may rejoin it
    readonly cutOffTime: number; // s cut off from her patch or stuck before he leaves the grid
  };
}

export interface ShioSlope {
  readonly angle: number; // rad off horizontal at most
  readonly rate: number; // m/s down or up at most
}

export type ShioHuntPhase = 'chase' | 'bring' | 'surface';

export interface ShioTarget {
  readonly position: THREE.Vector3;
  readonly facing: number; // rad
  readonly isSwimming: boolean;
  readonly isGliding: boolean;
  readonly isBowOut: boolean;
}

export interface ShioSetup {
  readonly scene: THREE.Scene;
  readonly model: GLTF;
  readonly heightField: HeightField;
  readonly navGrid: NavGrid; // his own swimmer copy: water is open
  readonly player: ShioTarget;
  readonly koi: Koi;
}

export interface ShioBody {
  x: number;
  y: number;
  z: number;
  yaw: number; // rad
  yawRate: number; // rad/s
  speed: number; // m/s
  pitch: number; // rad, nose down positive
  isInWater: boolean;
  diveDepth: number; // m under the surface pose
  diveWanted: number; // m diveDepth eases to
  wantedYaw: number; // rad, brain to body
  wantedSpeed: number; // m/s
  headingX: number; // smoothed wanted heading, NaN when unset
  headingZ: number;
  stuckTime: number; // s
  look: number; // rad his head turns toward what he watches
}

export interface InyoSense {
  x: number;
  y: number;
  z: number;
  vx: number; // m/s, eased
  vz: number;
  speed: number; // m/s
  facing: number; // rad, travel heading when moving
  slowFacing: number; // rad, followed at slotTurnRate, NaN until first sensed
  lastX: number; // NaN until first sensed
  lastZ: number;
}
