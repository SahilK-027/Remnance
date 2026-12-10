import type {
  AmbienceConfig,
  HallSoundsConfig,
  MixerConfig,
  MusicConfig,
  PlayerSoundsConfig,
} from '../Types/audio';

export const MIXER = {
  musicLevel: 0.4,
  taper: 2,
  ramp: 0.08,
  awayFade: 0.15,
  menuLevel: 0.5,
  menuLowpass: 900,
  openLowpass: 20000,
  menuRamp: 0.25,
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
    hunting: 0.7,
    danger: 0.8,
  },
  fades: { first: 0.15, scene: 3, worldIn: 6, danger: 2, calm: 5 },
  firstWorldDelay: 20,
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
  boatPaddleMin: 0.3,
  waterMargin: 0.25,
  grassOpen: 0.5,
  deepLeaves: 0.4,
  snowCover: 0.4,
};

export const HALL_SOUNDS: HallSoundsConfig = {
  fadeIn: 3,
  fadeOut: 1.5,
  beds: [
    [{ name: 'lightning_crackle', volume: 0.6 }],
    [
      { name: 'lava_bubble', volume: 0.8 },
      { name: 'fan_hum', volume: 0.5 },
    ],
    [{ name: 'poison_bubble', volume: 0.8 }],
  ],
};
