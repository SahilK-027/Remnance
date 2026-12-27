import type {
  EagleAct,
  EagleBehaviourConfig,
  EagleBirdConfig,
  EagleFlightConfig,
  EagleState,
  EagleTurnClips,
} from '../Types/eagle';
import type { BirdClip } from '../Types/pets';

const DEGREE = Math.PI / 180;

export const EAGLE = {
  birds: [
    { id: 'vayu', region: 0 }, // the region whose shrine it circles
    { id: 'sora', region: 1 },
    { id: 'kage', region: 2 },
  ],
  size: 1.35, // × the model, so it reads from the ground
  flight: {
    gravity: 9.8,
    turnGain: 0.7, // turn rate wanted per rad off course
    maxBank: 42 * DEGREE,
    bankEase: 2,
    speedEase: 0.7,
    climbEase: { air: 1.1, ground: 3 },
    pitchShare: 0.8,
    pitchEase: 2,
    clearance: 3, // kept above ground and water
    lookAhead: 2.4,
    wobble: { bank: 1.6 * DEGREE, rate: 0.55 },
  },
  behaviour: {
    motions: {
      soaring: { speed: 7.5, climb: 0.7 },
      gliding: { speed: 9.5, climb: -0.9 },
      flapping: { speed: 8.5, climb: 1 },
      swooping: { speed: 14, climb: -5 },
    },
    beatClimb: 0.7, // during the few beats of a glide
    circle: { min: 28, range: 8 },
    low: 11, // above the shrine's ground, where it starts to flap
    middle: 14, // where it stops flapping
    top: { min: 14, range: 3 }, // higher than this is above what the camera can show from the shrine
    soarTime: { min: 7, range: 7 },
    swoop: { chance: 0.5, height: 9, pass: 9, reached: 5, time: 8 }, // lowest point above the shrine's ground, and how far beside it
    call: { min: 14, range: 14 },
    beat: { min: 3, range: 4 },
    beatTime: 3.6,
  },
  clips: {
    soaring: { name: 'fly_soar', speed: 1 },
    gliding: { name: 'fly_glide', speed: 1 },
    flapping: { name: 'fly_flap', speed: 1 },
    swooping: { name: 'fly_swoop', speed: 1 },
  },
  turns: {
    left: { name: 'fly_turn_left', speed: 1 },
    right: { name: 'fly_turn_right', speed: 1 },
    from: 0.3, // turn rate where the clip starts, then where it ends
    until: 0.22,
  },
  acts: { call: 'fly_call', beat: 'fly_glide_flap' },
  callLength: 1.6, // leaves out the two short cries at the end of the clip, the sound is one long whistle
  clipEase: 3,
  fadeTime: 3,
} as const satisfies {
  readonly birds: readonly EagleBirdConfig[];
  readonly size: number;
  readonly flight: EagleFlightConfig;
  readonly behaviour: EagleBehaviourConfig;
  readonly clips: Record<EagleState, BirdClip>;
  readonly turns: EagleTurnClips;
  readonly acts: Record<EagleAct, string>;
  readonly callLength: number;
  readonly clipEase: number;
  readonly fadeTime: number;
};
