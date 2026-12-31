import type { DeerMood } from './deer';

export type MusicScene =
  | 'title'
  | 'credits'
  | 'world'
  | 'shrine'
  | 'hunting'
  | 'danger';

export type MusicStage = 'loading' | 'intro' | 'title' | 'credits' | 'play';

export interface GapRange {
  readonly min: number;
  readonly range: number;
}

export interface MusicTracks {
  readonly title: string;
  readonly credits: string;
  readonly hunting: string;
  readonly danger: string;
  readonly worldDay: readonly string[];
  readonly worldNight: readonly string[];
  readonly shrines: readonly string[];
}

export interface MusicFades {
  readonly first: number;
  readonly scene: number;
  readonly worldIn: number;
  readonly danger: number;
  readonly calm: number;
}

export interface MixerConfig {
  readonly musicLevel: number; // music bus gain at full settings, leaves room for effects
  readonly ambientLevel: number;
  readonly effectsLevel: number;
  readonly taper: number; // slider to gain exponent, 2 makes the slider feel even
  readonly ramp: number;
  readonly awayFade: number;
  readonly menuLevel: number;
  readonly menuLowpass: number;
  readonly openLowpass: number;
  readonly menuRamp: number;
  readonly worldFade: number;
}

export interface MusicConfig {
  readonly base: string;
  readonly tracks: MusicTracks;
  readonly gain: Readonly<Record<MusicScene, number>>; // per scene on the music bus, files are all -20 LUFS
  readonly fades: MusicFades;
  readonly firstWorldDelay: number;
  readonly returnDelay: number;
  readonly worldGap: GapRange;
  readonly shrineGap: GapRange;
  readonly nightFrom: number;
  readonly nightUntil: number;
  readonly dangerHold: number;
  readonly huntEnter: number; // time a weapon must stay out before the hunting score starts
  readonly huntHold: number;
  readonly minScene: number;
}

export interface MusicState {
  readonly stage: MusicStage;
  readonly shrine: number | null;
  readonly isThreatened: boolean;
  readonly isWeaponOut: boolean;
  readonly hour: number;
}

export type SoundBus = 'effects' | 'ambient';

export type SoundGroup =
  | 'footsteps'
  | 'player'
  | 'inyo'
  | 'yuta'
  | 'hunt'
  | 'creatures'
  | 'world'
  | 'shrine'
  | 'ambience'
  | 'ui'
  | 'stings';

export interface SoundSettings {
  readonly bus: SoundBus;
  readonly spatial: boolean; // placed in the world, false plays at the listener
  readonly refDist: number;
  readonly rolloff: number;
  readonly maxDist: number;
  readonly pitchJitter: number; // ± fraction of playback rate per play
  readonly volJitter: number; // ± fraction of gain per play
  readonly maxVoices: number;
  readonly stealSelf: boolean; // at maxVoices, cut the oldest instead of dropping the new one
  readonly cooldown: number;
  readonly priority: number; // weight when the voice cap must steal
  readonly maxDelay: number;
}

export interface SoundEntry extends Partial<SoundSettings> {
  readonly group: SoundGroup;
  readonly file?: string; // plays the files of another sound, path under sfx
  readonly takes?: number; // files name_1 to name_N, one file when absent
  readonly level: number; // dB the sound plays at, at refDist with every slider at full
}

export interface SoundEngineConfig {
  readonly base: string;
  readonly maxVoices: number;
  readonly cacheLife: number;
  readonly evictEvery: number;
  readonly lowpassNear: number;
  readonly lowpassFar: number;
  readonly maxTakeBoost: number; // × cap on lifting a quiet take to its level
  readonly loopFadeIn: number;
  readonly pauseFade: number;
  readonly stealFade: number;
  readonly placeRamp: number;
  readonly filterRamp: number;
  readonly loopPriority: number;
}

export interface PlayerSoundsEvents {
  stepped: SoundPosition;
}

export interface SoundPosition {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface SoundOptions {
  readonly position?: SoundPosition;
  readonly volume?: number;
  readonly pitch?: number; // × playback rate
  readonly delay?: number;
  readonly fadeIn?: number;
  readonly playsPaused?: boolean; // a loop that belongs to a menu, not to the frozen world
}

export type SoundName =
  | 'lava_bubble'
  | 'poison_bubble'
  | 'lightning_crackle'
  | 'fan_hum'
  | 'bee_swarm'
  | 'glider_flutter'
  | 'rabbit_squeal'
  | 'duck_quack'
  | 'duck_flap'
  | 'stag_call'
  | 'doe_call'
  | 'deer_hoof'
  | 'heron_call'
  | 'eagle_call'
  | 'heron_takeoff'
  | 'heron_flap'
  | 'heron_death'
  | 'chest_open'
  | 'coconut_land'
  | 'fruit_drop'
  | 'fruit_land'
  | 'quiver'
  | 'shimmer'
  | 'eerie_mist'
  | 'forest_night'
  | 'lake_shore'
  | 'meadow'
  | 'mountain_wind'
  | 'ocean'
  | 'winter'
  | 'blizzard'
  | 'rain_heavy'
  | 'rain_leaves'
  | 'rain_light'
  | 'thunder_close'
  | 'thunder_far'
  | 'wind_gusts'
  | 'bat_screech'
  | 'bats'
  | 'crab_scuttle'
  | 'macaw'
  | 'macaw_call'
  | 'pet_flap'
  | 'animal_breath'
  | 'otter_chirp'
  | 'otter_call'
  | 'owl_hoot'
  | 'rabbit_rustle'
  | 'songbird'
  | 'wing_flaps'
  | 'wolf_growl'
  | 'wolf_howl'
  | 'wolf_pack_far'
  | 'wolf_snarl_bark'
  | 'wolf_yelp'
  | 'bonkie_claw'
  | 'bonkie_growl'
  | 'bonkie_hit'
  | 'bonkie_rattle'
  | 'bonkie_rise'
  | 'bonkie_shatter'
  | 'bonkie_swing'
  | 'bear_attack'
  | 'bear_call'
  | 'bear_grunt'
  | 'bear_hurt'
  | 'bear_worn'
  | 'horse_breath'
  | 'horse_neigh'
  | 'horse_snort'
  | 'hoof_hard'
  | 'hoof_soft'
  | 'footstep_dirt'
  | 'footstep_grass'
  | 'footstep_mud'
  | 'footstep_rock'
  | 'footstep_sand'
  | 'footstep_shrine_stone'
  | 'footstep_snow'
  | 'footstep_water'
  | 'footstep_wood'
  | 'arrow_flyby'
  | 'bite_crunch'
  | 'bow_draw'
  | 'bow_out'
  | 'bow_release'
  | 'fire_flight'
  | 'fire_hit'
  | 'hit_dirt'
  | 'hit_flesh'
  | 'hit_rock'
  | 'hit_water'
  | 'hit_wood'
  | 'lightning_flight'
  | 'lightning_hit'
  | 'poison_flight'
  | 'poison_hit'
  | 'stick_heavy'
  | 'stick_hit'
  | 'stick_swing'
  | 'sword_draw'
  | 'sword_heavy'
  | 'sword_hit'
  | 'sword_spin'
  | 'sword_swing'
  | 'inyo_aha'
  | 'inyo_attack'
  | 'inyo_death'
  | 'inyo_glad'
  | 'inyo_hm'
  | 'inyo_hurt'
  | 'inyo_jump'
  | 'inyo_panting'
  | 'inyo_sigh'
  | 'inyo_surprised'
  | 'inyo_whistle_call'
  | 'inyo_whistle_sharp'
  | 'inyo_yay'
  | 'yuta_hello'
  | 'yuta_hm'
  | 'cloth'
  | 'deploy'
  | 'eat'
  | 'fall_wind'
  | 'glide_wind'
  | 'land'
  | 'land_gravel'
  | 'land_wood'
  | 'ledge_grab'
  | 'slide_rock'
  | 'slide_snow'
  | 'slip_scuff'
  | 'splash_big'
  | 'spring_boing'
  | 'swim'
  | 'whoosh'
  | 'fog_wipe_swell'
  | 'teleport'
  | 'tile_chime'
  | 'wake'
  | 'wall_dissolve'
  | 'sting_blood_moon'
  | 'sting_death'
  | 'sting_discovery'
  | 'sting_region_unlocked'
  | 'sting_solved'
  | 'ui_click'
  | 'ui_denied'
  | 'ui_heal'
  | 'ui_heartbeat'
  | 'ui_item_get'
  | 'ui_map_unfold'
  | 'ui_menu_open'
  | 'ui_zoom'
  | 'boat_hull'
  | 'boat_lever'
  | 'boat_wheels'
  | 'bush_rustle'
  | 'creak'
  | 'maze_walls_rebuild'
  | 'maze_walls_rise'
  | 'maze_walls_solved'
  | 'mill_creak'
  | 'dock_lap'
  | 'energy_wall_hum'
  | 'pebbles_tumble'
  | 'pluck'
  | 'pot_boil'
  | 'stick_pickup'
  | 'stone_grind'
  | 'thud'
  | 'torch';

export interface SoundVoice {
  readonly name: SoundName;
  readonly path: string;
  readonly takeGain: number;
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
  readonly panner: PannerNode | null;
  readonly filter: BiquadFilterNode | null;
  readonly settings: SoundSettings;
  readonly weight: number; // priority × audibility × volume when started
  readonly start: number;
  readonly isLoop: boolean;
}

export interface SoundBuffer {
  buffer: AudioBuffer | null;
  readonly ready: Promise<void>;
  lastUsed: number;
  isCore: boolean; // never evicted
}

export type SoundPreloadGroup =
  | 'core'
  | 'winter'
  | 'shrine'
  | 'wolves'
  | 'bonkies'
  | 'yutaTalk';

export interface AmbienceConfig {
  readonly evalEvery: number;
  readonly smooth: number;
  readonly startAt: number;
  readonly stopAfter: number;
  readonly fadeIn: number;
  readonly fadeOut: number;
  readonly waterRing: number;
  readonly waterProbes: number;
  readonly dangerDuck: number;
  readonly stormHold: number;
  readonly birdGap: GapRange;
  readonly birdRing: readonly [number, number];
  readonly birdLift: number;
  readonly canopyHush: number;
  readonly birdMin: number;
  readonly howlGap: GapRange;
  readonly howlRing: readonly [number, number];
  readonly howlMin: number;
}

export interface AmbienceState {
  readonly isActive: boolean;
  readonly position: SoundPosition;
  readonly isSealed: boolean;
  readonly isThreatened: boolean;
}

export type AmbienceLoop =
  | 'forest_night'
  | 'meadow'
  | 'lake_shore'
  | 'ocean'
  | 'mountain_wind'
  | 'winter'
  | 'eerie_mist'
  | 'rain_light'
  | 'rain_heavy'
  | 'rain_leaves'
  | 'wind_gusts'
  | 'blizzard';

export interface SoundPlayer {
  play(name: SoundName, options?: SoundOptions): void;
  loop(name: SoundName, options?: SoundOptions): SoundHandle;
}

export interface SoundHandle {
  setPosition(position: SoundPosition): void;
  setVolume(volume: number, ramp: number): void;
  setPitch(pitch: number, ramp: number): void;
  stop(fade: number): void;
}

export type FootSurface =
  | 'grass'
  | 'dirt'
  | 'rock'
  | 'sand'
  | 'snow'
  | 'water'
  | 'mud'
  | 'wood'
  | 'shrine_stone';

export interface MountVoice {
  readonly rest: SoundName;
  readonly call: SoundName;
  readonly tired: SoundName;
}

export interface MountFightVoice {
  readonly attack: SoundName;
  readonly hurt: SoundName;
  readonly worn: SoundName; // loops while he is knocked down
}

export type Breather = 'horo' | 'kuma' | 'kiro';

export type AnimalBreathsConfig = Readonly<
  Record<
    Breather,
    {
      readonly gap: GapRange;
      readonly volume: number;
      readonly pitch: number;
    }
  >
>;

export type PetCaller = 'mavi' | 'reva' | 'shio'; // Kiro and the mounts voice themselves

export interface PetSoundsConfig {
  readonly first: GapRange;
  readonly calls: Readonly<
    Record<
      PetCaller,
      {
        readonly name: SoundName;
        readonly gap: GapRange;
        readonly volume: number;
        readonly pitch: number;
        readonly again: number;
      }
    >
  >;
  readonly againGap: GapRange;
  readonly flaps: Readonly<
    Record<'mavi' | 'reva', { readonly volume: number; readonly pitch: number }>
  >;
}

export type DeerCallsConfig = Readonly<
  Record<DeerMood, { readonly volume: number; readonly pitch: number }>
>;

export interface MountSoundsConfig {
  readonly voice: MountVoice | null;
  readonly fight: MountFightVoice | null;
  readonly step: { readonly hard: SoundName; readonly soft: SoundName } | null;
  readonly hoofVolume: number;
  readonly textureVolume: number;
  readonly texturePitch: number; // × playback rate, heavier than Inyo's step
  readonly swimMin: number;
  readonly swimVolume: number;
  readonly swimPitch: number; // × playback rate
  readonly splashPitch: number; // × playback rate
  readonly restSnortGap: GapRange; // time between snorts at rest without a rider
  readonly rideSnortGap: GapRange;
  readonly restCallChance: number;
  readonly neighGap: GapRange;
  readonly windedAfter: number;
  readonly jumpSnortVolume: number;
  readonly jumpSnortPitch: number; // × playback rate, sharper than a resting snort
  readonly landVolume: number;
  readonly landPitch: number; // × playback rate, heavier than Inyo's landing
  readonly rearNeighGap: number;
  readonly loopFadeIn: number;
  readonly loopFadeOut: number;
}

export interface PlayerSoundsConfig {
  readonly surprisedGap: number;
  readonly thudFrom: number;
  readonly attackVoiceEvery: number;
  readonly footDown: number;
  readonly footUp: number;
  readonly lowCreep: number;
  readonly stepMinSpeed: number;
  readonly stepVolume: readonly [number, number]; // base, gain per m/s
  readonly creak: {
    readonly every: readonly [number, number];
    readonly volume: number;
  }; // steps between two creaks of an old floor
  readonly jumpVoiceEvery: number;
  readonly sighAfter: number;
  readonly heartbeatGap: number;
  readonly heartbeatBeats: number;
  readonly fallWindFrom: number;
  readonly fallWindRange: number;
  readonly loopFadeIn: number;
  readonly loopFadeOut: number;
  readonly loopRamp: number;
  readonly swimMin: number;
  readonly boatWheels: {
    readonly from: number;
    readonly volume: readonly [number, number];
    readonly pitch: readonly [number, number]; // × playback rate
  };
  readonly waterMargin: number;
  readonly bareCanopy: number;
  readonly deepGrass: number;
  readonly snowCover: number;
}

export interface HallBed {
  readonly name: SoundName;
  readonly volume: number;
  readonly isAtHazard: boolean; // plays from the nearest lava or poison surface instead of everywhere
}

export interface HallSoundsConfig {
  readonly fadeIn: number;
  readonly fadeOut: number;
  readonly beds: readonly (readonly HallBed[])[];
}

// Firefox has only these setters, not the positionX and forwardX params
export interface OlderAudioListener {
  setPosition(x: number, y: number, z: number): void;
  setOrientation(
    forwardX: number,
    forwardY: number,
    forwardZ: number,
    upX: number,
    upY: number,
    upZ: number,
  ): void;
}
