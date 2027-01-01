import type {
  AmbienceConfig,
  AnimalBreathsConfig,
  DeerCallsConfig,
  HallSoundsConfig,
  MixerConfig,
  MountSoundsConfig,
  MusicConfig,
  PetSoundsConfig,
  PlayerSoundsConfig,
} from '../Types/audio';

export const MIXER = {
  musicLevel: 0.5,
  effectsLevel: 0.7,
  ambientLevel: 0.6,
  taper: 2,
  ramp: 0.08,
  awayFade: 0.15,
  menuLevel: 0.5,
  menuLowpass: 900,
  openLowpass: 20000,
  menuRamp: 0.25,
  worldFade: 0.4,
} as const satisfies MixerConfig;

export const MUSIC = {
  base: '/assets/audio/music/',
  tracks: {
    title: 'music_title.m4a',
    credits: 'music_credits.m4a',
    hunting: 'music_hunting.m4a',
    danger: 'music_danger.m4a',
    worldDay: ['music_world_day_01.m4a', 'music_world_day_02.m4a'],
    worldNight: ['music_world_night_01.m4a'],
    shrines: [
      'music_shrine_blue.m4a',
      'music_shrine_red.m4a',
      'music_shrine_green.m4a',
    ],
  },
  gain: {
    title: 1,
    credits: 1,
    world: 0.85,
    shrine: 0.8,
    hunting: 0.55,
    danger: 0.8,
  },
  fades: { first: 0.15, scene: 3, worldIn: 6, danger: 2, calm: 5 },
  firstWorldDelay: 4,
  returnDelay: 30,
  worldGap: { min: 60, range: 90 },
  shrineGap: { min: 30, range: 30 },
  nightFrom: 19,
  nightUntil: 6,
  dangerHold: 8,
  huntEnter: 6,
  huntHold: 2,
  minScene: 4,
} as const satisfies MusicConfig;

export const AMBIENCE: AmbienceConfig = {
  evalEvery: 0.25,
  smooth: 2.5,
  startAt: 0.02,
  stopAfter: 4,
  fadeIn: 2,
  fadeOut: 1,
  waterRing: 14,
  waterProbes: 8,
  dangerDuck: 0.6,
  stormHold: 45,
  birdGap: { min: 10, range: 15 },
  birdRing: [8, 25],
  birdLift: 4,
  birdMin: 0.3,
  canopyHush: 1,
  howlGap: { min: 90, range: 120 },
  howlRing: [150, 300],
  howlMin: 0.6,
};

export const PLAYER_SOUNDS: PlayerSoundsConfig = {
  footDown: 0.03,
  footUp: 0.07,
  lowCreep: 0.08,
  stepMinSpeed: 0.4,
  stepVolume: [0.45, 1 / 9],
  creak: { every: [9, 18], volume: 0.3 },
  jumpVoiceEvery: 3,
  sighAfter: 60,
  surprisedGap: 90,
  thudFrom: 0.7,
  attackVoiceEvery: 4,
  heartbeatGap: 1.1,
  heartbeatBeats: 6,
  fallWindFrom: 6,
  fallWindRange: 14,
  loopFadeIn: 0.4,
  loopFadeOut: 0.5,
  loopRamp: 0.2,
  swimMin: 0.3,
  boatWheels: { from: 0.3, volume: [0.25, 1], pitch: [0.7, 1.05] }, // silent below from, then volume and pitch rise up to full speed
  waterMargin: 0.25,
  bareCanopy: 0.85,
  deepGrass: 0.4,
  snowCover: 0.4,
};

export const HORSE_SOUNDS: MountSoundsConfig = {
  voice: { rest: 'horse_snort', call: 'horse_neigh', tired: 'horse_breath' },
  fight: null,
  step: { hard: 'hoof_hard', soft: 'hoof_soft' }, // laid over the ground's own footstep
  hoofVolume: 0.65,
  textureVolume: 0.3,
  texturePitch: 0.72,
  swimMin: 0.3,
  swimVolume: 1,
  swimPitch: 0.8,
  splashPitch: 0.8,
  restSnortGap: { min: 6, range: 8 },
  restCallChance: 0.15, // how often a snort at rest is a call instead
  rideSnortGap: { min: 9, range: 11 },
  neighGap: { min: 45, range: 35 },
  windedAfter: 3,
  jumpSnortVolume: 1.3,
  jumpSnortPitch: 1.1,
  landVolume: 1.2,
  landPitch: 0.65,
  rearNeighGap: 6,
  loopFadeIn: 0.6,
  loopFadeOut: 0.5,
};

export const BEAR_SOUNDS: MountSoundsConfig = {
  ...HORSE_SOUNDS,
  voice: { rest: 'bear_grunt', call: 'bear_call', tired: 'bear_grunt' },
  fight: { attack: 'bear_attack', hurt: 'bear_hurt', worn: 'bear_worn' },
  step: null,
  textureVolume: 0.9,
  texturePitch: 0.7,
  restSnortGap: { min: 7, range: 8 },
};

export const ANIMAL_BREATHS: AnimalBreathsConfig = {
  horo: { gap: { min: 6, range: 4 }, volume: 0.5, pitch: 1.1 }, // gap from the start of one breath to the next
  kuma: { gap: { min: 6, range: 4 }, volume: 0.65, pitch: 0.85 },
  kiro: { gap: { min: 7, range: 5 }, volume: 0.35, pitch: 1.5 },
};

export const PET_SOUNDS: PetSoundsConfig = {
  first: { min: 1.5, range: 2 }, // the greeting after a pet comes out
  calls: {
    mavi: {
      name: 'macaw_call',
      gap: { min: 9, range: 9 },
      volume: 0.8,
      pitch: 1,
      again: 0.3, // chance that another call follows at once
    },
    reva: {
      name: 'owl_hoot',
      gap: { min: 9, range: 9 },
      volume: 0.7,
      pitch: 1,
      again: 0,
    },
    shio: {
      name: 'otter_call',
      gap: { min: 13, range: 17 },
      volume: 0.8,
      pitch: 1.12,
      again: 0,
    },
  },
  againGap: { min: 0.8, range: 0.7 },
  flaps: {
    mavi: { volume: 1, pitch: 1.2 },
    reva: { volume: 0.95, pitch: 0.85 },
  },
};

export const DEER_CALLS: DeerCallsConfig = {
  calm: { volume: 0.5, pitch: 0.9 },
  alarm: { volume: 1, pitch: 1 },
  hurt: { volume: 1.1, pitch: 1.12 },
};

export const HALL_SOUNDS: HallSoundsConfig = {
  fadeIn: 3,
  fadeOut: 1.5,
  beds: [
    [
      { name: 'lake_shore', volume: 0.3, isAtHazard: false },
      { name: 'lightning_crackle', volume: 0.06, isAtHazard: false },
    ],
    [
      { name: 'lava_bubble', volume: 0.8, isAtHazard: false },
      { name: 'fan_hum', volume: 0.5, isAtHazard: false },
    ],
    [{ name: 'poison_bubble', volume: 0.9, isAtHazard: true }],
  ],
};
