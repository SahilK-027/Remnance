export type MusicScene =
  | 'title'
  | 'credits'
  | 'world'
  | 'shrine'
  | 'hunting'
  | 'danger';

export type MusicStage = 'loading' | 'intro' | 'title' | 'credits' | 'play';

export interface GapRange {
  readonly min: number; // s
  readonly range: number; // s added at random on top of min
}

export interface MusicTracks {
  readonly title: string;
  readonly credits: string;
  readonly hunting: string;
  readonly danger: string;
  readonly worldDay: readonly string[];
  readonly worldNight: readonly string[];
  readonly shrines: readonly string[]; // one per region, in region order
}

export interface MusicFades {
  readonly first: number; // s, the title's first note after the begin press
  readonly scene: number; // s, crossfade between scenes
  readonly worldIn: number; // s, a world or shrine track starting out of silence
  readonly danger: number; // s, danger fading in
  readonly calm: number; // s, danger or hunting fading out
}

export interface MixerConfig {
  readonly musicLevel: number; // music bus gain at full settings, leaves room for effects
  readonly ambientLevel: number; // ambience bus gain at full settings, beds stay under everything
  readonly effectsLevel: number; // effects bus gain at full settings, keeps one-shots near the music
  readonly taper: number; // slider to gain exponent, 2 makes the slider feel even
  readonly ramp: number; // s time constant of a settings change
  readonly awayFade: number; // s time constant while the tab or window loses focus
  readonly menuLevel: number; // music gain behind an open menu or map
  readonly menuLowpass: number; // Hz, music behind a menu sounds muffled
  readonly openLowpass: number; // Hz, the filter while nothing covers the game
  readonly menuRamp: number; // s time constant of the menu duck
  readonly worldFade: number; // s time constant of the world mute on title, intro and credits
}

export interface MusicConfig {
  readonly base: string;
  readonly tracks: MusicTracks;
  readonly gain: Readonly<Record<MusicScene, number>>; // per scene on the music bus, files are all -20 LUFS
  readonly fades: MusicFades;
  readonly firstWorldDelay: number; // s of quiet after play begins
  readonly returnDelay: number; // s of quiet after danger or hunting ends
  readonly worldGap: GapRange; // silence between world tracks
  readonly shrineGap: GapRange; // silence before a shrine track plays again
  readonly nightFrom: number; // h the night list takes over
  readonly nightUntil: number; // h the day list returns
  readonly dangerHold: number; // s danger keeps playing after the last threat
  readonly huntEnter: number; // s the bow must stay out before the hunting score starts
  readonly huntHold: number; // s hunting keeps playing after the bow is put away
  readonly minScene: number; // s between calm scene changes
}

export interface MusicState {
  readonly stage: MusicStage;
  readonly shrine: number | null; // region of the open shrine hall
  readonly isThreatened: boolean; // a wolf hunts Inyo or a bat swarm dives
  readonly isBowOut: boolean;
  readonly hour: number;
}

export type SoundBus = 'effects' | 'ambient';

export type SoundGroup =
  | 'footsteps'
  | 'player'
  | 'inyo'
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
  readonly refDist: number; // m at which the sound is at full level
  readonly rolloff: number; // inverse roll-off factor past refDist
  readonly maxDist: number; // m, culled beyond this
  readonly pitchJitter: number; // ± fraction of playback rate per play
  readonly volJitter: number; // ± fraction of gain per play
  readonly maxVoices: number; // voices of this sound at once
  readonly stealSelf: boolean; // at maxVoices, cut the oldest instead of dropping the new one
  readonly cooldown: number; // s between two plays of this sound
  readonly priority: number; // weight when the voice cap must steal
  readonly maxDelay: number; // s a sound still loading may arrive late and still play
}

export interface SoundEntry extends Partial<SoundSettings> {
  readonly group: SoundGroup;
  readonly takes?: number; // files name_1 to name_N, one file when absent
  readonly level: number; // dB the sound plays at, at refDist with every slider at full
}

export interface SoundEngineConfig {
  readonly base: string;
  readonly maxVoices: number;
  readonly cacheLife: number; // s an unused buffer outside the core set stays decoded
  readonly evictEvery: number; // s between cache sweeps
  readonly lowpassNear: number; // Hz at the listener
  readonly lowpassFar: number; // Hz at maxDist, far sounds lose their air
  readonly maxTakeBoost: number; // × cap on lifting a quiet take to its level
  readonly loopFadeIn: number; // s
  readonly stealFade: number; // s a stolen voice takes to go
  readonly placeRamp: number; // s time constant of a panner move
  readonly filterRamp: number; // s time constant of the distance low-pass
  readonly loopPriority: number; // × priority of a loop over its one-shots
}

export interface SoundPosition {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface SoundOptions {
  readonly position?: SoundPosition; // omitted plays at the listener
  readonly volume?: number;
  readonly pitch?: number; // × playback rate
  readonly delay?: number; // s
  readonly fadeIn?: number; // s
}

export type SoundName =
  | 'lava_bubble'
  | 'poison_bubble'
  | 'lightning_crackle'
  | 'fan_hum'
  | 'bee_swarm'
  | 'glider_flutter'
  | 'rabbit_squeal'
  | 'heron_call'
  | 'heron_takeoff'
  | 'heron_flap'
  | 'heron_death'
  | 'chest_open'
  | 'fruit_drop'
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
  | 'fish_splash'
  | 'macaw'
  | 'otter_chirp'
  | 'owl_hoot'
  | 'rabbit_rustle'
  | 'songbird'
  | 'wing_flaps'
  | 'wolf_growl'
  | 'wolf_howl'
  | 'wolf_pack_far'
  | 'wolf_snarl_bark'
  | 'wolf_yelp'
  | 'horse_breath'
  | 'horse_neigh'
  | 'horse_snort'
  | 'hoof_hard'
  | 'hoof_soft'
  | 'footstep_dirt'
  | 'footstep_grass'
  | 'footstep_leaves'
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
  | 'bow_release_alt'
  | 'fire_flight'
  | 'fire_hit'
  | 'hit_flesh'
  | 'hit_rock'
  | 'hit_water'
  | 'hit_wood'
  | 'lightning_flight'
  | 'lightning_hit'
  | 'poison_flight'
  | 'poison_hit'
  | 'inyo_attack'
  | 'inyo_death'
  | 'inyo_hurt'
  | 'inyo_jump'
  | 'inyo_panting'
  | 'inyo_sigh'
  | 'inyo_surprised'
  | 'inyo_whistle_call'
  | 'inyo_whistle_sharp'
  | 'inyo_yay'
  | 'cloth'
  | 'deploy'
  | 'eat'
  | 'fall_wind'
  | 'glide_wind'
  | 'land'
  | 'land_gravel'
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
  | 'sting_danger'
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
  | 'boat_hull'
  | 'bush_rustle'
  | 'creak'
  | 'dock_lap'
  | 'energy_wall_hum'
  | 'paddle'
  | 'pebbles_tumble'
  | 'pluck'
  | 'pot_boil'
  | 'stone_grind'
  | 'thud'
  | 'torch';

export interface SoundVoice {
  readonly name: SoundName;
  readonly path: string;
  readonly takeGain: number; // brings this file to its sound's level
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
  readonly panner: PannerNode | null;
  readonly filter: BiquadFilterNode | null;
  readonly settings: SoundSettings;
  readonly weight: number; // priority × audibility × volume when started
  readonly start: number; // context time
  readonly isLoop: boolean;
}

export interface SoundBuffer {
  buffer: AudioBuffer | null;
  readonly ready: Promise<void>;
  lastUsed: number; // context time
  isCore: boolean; // never evicted
}

export type SoundPreloadGroup = 'core' | 'winter' | 'shrine' | 'wolves';

export interface AmbienceConfig {
  readonly evalEvery: number; // s between weight evaluations
  readonly smooth: number; // s time constant of weight changes, walking into a wood fades it in
  readonly startAt: number; // weight at which a loop starts streaming
  readonly stopAfter: number; // s below startAt before a loop is released
  readonly fadeIn: number; // s
  readonly fadeOut: number; // s
  readonly waterRing: number; // m radius of the water probe ring
  readonly waterProbes: number;
  readonly dangerDuck: number; // ambience level while something hunts Inyo
  readonly stormHold: number; // s rain stays heavy after a strike
  readonly birdGap: GapRange; // s between songbird calls
  readonly birdRing: readonly [number, number]; // m from Inyo a bird calls from
  readonly birdLift: number; // m above Inyo
  readonly canopyHush: number; // share of wind the deep forest canopy blocks
  readonly birdMin: number; // bird weight below which no bird calls
  readonly howlGap: GapRange; // s between far pack howls at night
  readonly howlRing: readonly [number, number]; // m from Inyo a far pack howls from
  readonly howlMin: number; // night weight below which no pack howls
}

export interface AmbienceState {
  readonly isActive: boolean; // in play, outside a shrine hall
  readonly position: SoundPosition;
  readonly isSealed: boolean; // standing in a region still under the curse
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
  stop(fade: number): void;
}

export type FootSurface =
  | 'grass'
  | 'dirt'
  | 'leaves'
  | 'rock'
  | 'sand'
  | 'snow'
  | 'water'
  | 'mud'
  | 'wood'
  | 'shrine_stone';

export interface HorseSoundsConfig {
  readonly hoofVolume: number;
  readonly textureVolume: number; // the ground's own footstep under a soft hoof
  readonly texturePitch: number; // × playback rate, heavier than Inyo's step
  readonly swimMin: number; // m/s
  readonly swimVolume: number;
  readonly swimPitch: number; // × playback rate
  readonly splashPitch: number; // × playback rate
  readonly restSnortGap: GapRange; // s between snorts at rest without a rider
  readonly rideSnortGap: GapRange; // s between snorts under Inyo
  readonly neighGap: GapRange; // s before another gallop may start with a neigh
  readonly windedAfter: number; // s of gallop that end in a snort
  readonly jumpSnortVolume: number;
  readonly jumpSnortPitch: number; // × playback rate, sharper than a resting snort
  readonly landVolume: number;
  readonly landPitch: number; // × playback rate, heavier than Inyo's landing
  readonly rearNeighGap: number; // s after a neigh in which a rear only snorts
  readonly loopFadeIn: number; // s
  readonly loopFadeOut: number; // s
}

export interface PlayerSoundsConfig {
  readonly surprisedGap: number; // s, least time between Inyo's startled gasps
  readonly thudFrom: number; // landing strength, 0 to 1, that adds a body thud
  readonly attackVoiceEvery: number; // shots per effort grunt
  readonly footDown: number; // m above the foot's recent low counts as planted
  readonly footUp: number; // m above it counts as lifted, arms the next step
  readonly lowCreep: number; // m/s the remembered low drifts up, follows slopes
  readonly stepMinSpeed: number; // m/s, slower is shuffling and makes no steps
  readonly stepVolume: readonly [number, number]; // base, gain per m/s
  readonly jumpVoiceEvery: number; // one jump in this many grunts
  readonly sighAfter: number; // s standing still before Inyo sighs
  readonly heartbeatGap: number; // s between beats
  readonly heartbeatBeats: number; // beats after a hit, then quiet until the next hit
  readonly fallWindFrom: number; // m/s fall speed the wind starts
  readonly fallWindRange: number; // m/s over which it reaches full
  readonly loopFadeIn: number; // s
  readonly loopFadeOut: number; // s
  readonly loopRamp: number; // s
  readonly swimMin: number; // m/s
  readonly boatPaddleMin: number; // m/s
  readonly waterMargin: number; // m above the water line the feet count as wet
  readonly bareCanopy: number; // canopy share above which the ground under the trees is bare
  readonly autumnLeafCanopy: number; // canopy share above which fallen autumn leaves cover the grass
  readonly deepLeaves: number; // deep forest share above which the ground is leaves
  readonly snowCover: number; // snow layer opacity above which steps are snow
}

export interface HallBed {
  readonly name: SoundName;
  readonly volume: number;
  readonly isAtHazard: boolean; // plays from the nearest lava or poison surface instead of everywhere
}

export interface HallSoundsConfig {
  readonly fadeIn: number; // s
  readonly fadeOut: number; // s
  readonly beds: readonly (readonly HallBed[])[]; // per region: blue, red, green
}
