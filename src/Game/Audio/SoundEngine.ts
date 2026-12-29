import type * as THREE from 'three';
import {
  SOUND_BASE,
  SOUND_ENGINE,
  SOUND_GROUPS,
  SOUND_PRELOAD,
  SOUND_TAKE_LEVELS,
  SOUNDS,
} from '../../Config/sound';
import type {
  OlderAudioListener,
  SoundBuffer,
  SoundBus,
  SoundName,
  SoundOptions,
  SoundPosition,
  SoundPreloadGroup,
  SoundSettings,
  SoundVoice,
} from '../../Types/audio';
import SoundLoop from './SoundLoop';

export default class SoundEngine {
  private readonly context: AudioContext;
  private readonly buses: Readonly<Record<SoundBus, AudioNode>>;
  private readonly worldLoops: GainNode; // silent while the game is paused
  private readonly buffers: Map<string, SoundBuffer>;
  private readonly voices: Set<SoundVoice>;
  private readonly lastPlayed: Map<SoundName, number>;
  private readonly lastTake: Map<SoundName, number>;
  private readonly settingsCache: Map<SoundName, SoundSettings>;
  private readonly listener: { x: number; y: number; z: number };
  private sinceEvict: number;

  public constructor(
    context: AudioContext,
    buses: Readonly<Record<SoundBus, AudioNode>>,
  ) {
    this.context = context;
    this.buses = buses;
    this.worldLoops = context.createGain();
    this.worldLoops.connect(buses.effects);
    this.buffers = new Map();
    this.voices = new Set();
    this.lastPlayed = new Map();
    this.lastTake = new Map();
    this.settingsCache = new Map();
    this.listener = { x: 0, y: 0, z: 0 };
    this.sinceEvict = 0;
  }

  public set isPaused(isPaused: boolean) {
    this.worldLoops.gain.setTargetAtTime(
      isPaused ? 0 : 1,
      this.context.currentTime,
      SOUND_ENGINE.pauseFade,
    );
  }

  public preload(group: SoundPreloadGroup, isCore: boolean): Promise<void> {
    const waits: Promise<void>[] = [];
    for (const name of SOUND_PRELOAD[group]) {
      for (const path of SoundEngine.paths(name)) {
        waits.push(this.load(path, isCore).ready);
      }
    }
    return Promise.all(waits).then(() => undefined);
  }

  public play(name: SoundName, options: SoundOptions = {}): SoundVoice | null {
    const settings = this.settings(name);
    const now = this.context.currentTime;
    const last = this.lastPlayed.get(name);
    if (last !== undefined && now - last < settings.cooldown) return null;

    const position = settings.spatial ? (options.position ?? null) : null;
    const distance = this.distance(position);
    if (position && distance > settings.maxDist) return null;
    if (!this.makeRoomFor(name, settings)) return null;

    const weight =
      settings.priority *
      SoundEngine.audibility(settings, distance) *
      (options.volume ?? 1);
    if (this.voices.size >= SOUND_ENGINE.maxVoices && !this.stealFor(weight)) {
      return null;
    }

    const path = this.pickTake(name);
    const entry = this.load(path, false);
    entry.lastUsed = now;
    this.lastPlayed.set(name, now);

    if (!entry.buffer) {
      entry.ready
        .then(() => {
          if (this.context.currentTime - now > settings.maxDelay) return;
          this.start(
            name,
            path,
            entry.buffer,
            position,
            options,
            weight,
            false,
          );
        })
        .catch(console.error);
      return null;
    }
    return this.start(
      name,
      path,
      entry.buffer,
      position,
      options,
      weight,
      false,
    );
  }

  public loop(name: SoundName, options: SoundOptions = {}): SoundLoop {
    const settings = this.settings(name);
    const path = SoundEngine.path(name, 0);
    const entry = this.load(path, false);
    const sound = new SoundLoop(this, name, settings, options);
    const begin = (): void => {
      if (sound.isStopped) return;
      entry.lastUsed = this.context.currentTime;
      sound.attach(
        this.start(
          name,
          path,
          entry.buffer,
          settings.spatial ? sound.position : null,
          { ...options, volume: sound.volume },
          settings.priority * SOUND_ENGINE.loopPriority,
          true,
        ),
      );
    };
    if (entry.buffer) begin();
    else entry.ready.then(begin).catch(console.error);
    return sound;
  }

  public place(voice: SoundVoice, position: SoundPosition): void {
    const { panner, filter } = voice;
    if (!panner || !filter) return;
    const now = this.context.currentTime;
    const ramp = SOUND_ENGINE.placeRamp;
    panner.positionX.setTargetAtTime(position.x, now, ramp);
    panner.positionY.setTargetAtTime(position.y, now, ramp);
    panner.positionZ.setTargetAtTime(position.z, now, ramp);
    filter.frequency.setTargetAtTime(
      this.lowpass(voice.settings, position),
      now,
      SOUND_ENGINE.filterRamp,
    );
  }

  public setVoiceVolume(voice: SoundVoice, volume: number, ramp: number): void {
    voice.gain.gain.setTargetAtTime(
      voice.takeGain * volume,
      this.context.currentTime,
      ramp,
    );
  }

  public setVoicePitch(voice: SoundVoice, pitch: number, ramp: number): void {
    voice.source.playbackRate.setTargetAtTime(
      pitch,
      this.context.currentTime,
      ramp,
    );
  }

  public kill(voice: SoundVoice, fade: number): void {
    const now = this.context.currentTime;
    const { gain } = voice.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(0, now + fade);
    voice.source.stop(now + fade + SOUND_ENGINE.stealFade);
    this.voices.delete(voice);
  }

  public stopAll(fade: number): void {
    for (const voice of [...this.voices]) this.kill(voice, fade);
  }

  public update(camera: THREE.Camera, delta: number): void {
    const matrix = camera.matrixWorld.elements;
    this.listener.x = matrix[12];
    this.listener.y = matrix[13];
    this.listener.z = matrix[14];
    this.hear(matrix);
    this.sinceEvict += delta;
    if (this.sinceEvict < SOUND_ENGINE.evictEvery) return;
    this.sinceEvict = 0;
    this.evict();
  }

  public destroy(): void {
    this.stopAll(0);
    this.worldLoops.disconnect();
    this.buffers.clear();
  }

  private static path(name: SoundName, take: number): string {
    const entry = SOUNDS[name];
    const file =
      entry.group === 'ambience'
        ? `ambience/amb_${name}`
        : `sfx/${entry.file ?? `${entry.group}/sfx_${name}`}`;
    if ((entry.takes ?? 1) === 1) return `${file}.ogg`;
    return `${file}_${String(take + 1)}.ogg`;
  }

  private static paths(name: SoundName): string[] {
    return [...Array(SOUNDS[name].takes ?? 1).keys()].map((take) =>
      SoundEngine.path(name, take),
    );
  }

  private static takeName(path: string): string {
    const file = path.slice(path.lastIndexOf('/') + 1, -'.ogg'.length);
    return file.slice(file.indexOf('_') + 1);
  }

  private static audibility(settings: SoundSettings, distance: number): number {
    if (!settings.spatial) return 1;
    const { refDist, rolloff } = settings;
    return refDist / (refDist + rolloff * Math.max(0, distance - refDist));
  }

  private hear(matrix: THREE.Matrix4Tuple): void {
    const { listener } = this.context;
    const older: OlderAudioListener = listener;
    if (!('positionX' in older)) {
      older.setPosition(matrix[12], matrix[13], matrix[14]);
      older.setOrientation(
        -matrix[8],
        -matrix[9],
        -matrix[10],
        matrix[4],
        matrix[5],
        matrix[6],
      );
      return;
    }
    const now = this.context.currentTime;
    const ramp = SOUND_ENGINE.placeRamp;
    listener.positionX.setTargetAtTime(matrix[12], now, ramp);
    listener.positionY.setTargetAtTime(matrix[13], now, ramp);
    listener.positionZ.setTargetAtTime(matrix[14], now, ramp);
    listener.forwardX.setTargetAtTime(-matrix[8], now, ramp);
    listener.forwardY.setTargetAtTime(-matrix[9], now, ramp);
    listener.forwardZ.setTargetAtTime(-matrix[10], now, ramp);
    listener.upX.setTargetAtTime(matrix[4], now, ramp);
    listener.upY.setTargetAtTime(matrix[5], now, ramp);
    listener.upZ.setTargetAtTime(matrix[6], now, ramp);
  }

  private settings(name: SoundName): SoundSettings {
    let settings = this.settingsCache.get(name);
    if (settings) return settings;
    const entry = SOUNDS[name];
    settings = { ...SOUND_BASE, ...SOUND_GROUPS[entry.group], ...entry };
    this.settingsCache.set(name, settings);
    return settings;
  }

  private takeGain(name: SoundName, path: string): number {
    const measured = SOUND_TAKE_LEVELS[SoundEngine.takeName(path)];
    if (measured === undefined) return 1;
    return Math.min(
      SOUND_ENGINE.maxTakeBoost,
      10 ** ((SOUNDS[name].level - measured) / 20),
    );
  }

  private load(path: string, isCore: boolean): SoundBuffer {
    const known = this.buffers.get(path);
    if (known) {
      known.isCore ||= isCore;
      return known;
    }
    const entry: SoundBuffer = {
      buffer: null,
      lastUsed: this.context.currentTime,
      isCore,
      ready: fetch(SOUND_ENGINE.base + path)
        .then((response) => response.arrayBuffer())
        .then((data) => this.context.decodeAudioData(data))
        .then((buffer) => {
          entry.buffer = buffer;
        })
        .catch((error: unknown) => {
          this.buffers.delete(path);
          console.warn(`sound ${path} failed`, error);
        }),
    };
    this.buffers.set(path, entry);
    return entry;
  }

  private evict(): void {
    const now = this.context.currentTime;
    const playing = new Set([...this.voices].map((voice) => voice.path));
    for (const [path, entry] of this.buffers) {
      if (entry.isCore || !entry.buffer || playing.has(path)) continue;
      if (now - entry.lastUsed > SOUND_ENGINE.cacheLife) {
        this.buffers.delete(path);
      }
    }
  }

  private pickTake(name: SoundName): string {
    const takes = SOUNDS[name].takes ?? 1;
    if (takes === 1) return SoundEngine.path(name, 0);
    const last = this.lastTake.get(name) ?? -1;
    let take = Math.floor(Math.random() * (takes - 1));
    if (take >= last) take++;
    this.lastTake.set(name, take);
    return SoundEngine.path(name, take);
  }

  private distance(position: SoundPosition | null): number {
    if (!position) return 0;
    const { listener } = this;
    return Math.hypot(
      position.x - listener.x,
      position.y - listener.y,
      position.z - listener.z,
    );
  }

  private lowpass(settings: SoundSettings, position: SoundPosition): number {
    const far = Math.min(1, this.distance(position) / settings.maxDist);
    const { lowpassNear, lowpassFar } = SOUND_ENGINE;
    return lowpassNear * (lowpassFar / lowpassNear) ** far;
  }

  private makeRoomFor(name: SoundName, settings: SoundSettings): boolean {
    let oldest: SoundVoice | null = null;
    let count = 0;
    for (const voice of this.voices) {
      if (voice.name !== name) continue;
      count++;
      if (!oldest || voice.start < oldest.start) oldest = voice;
    }
    if (count < settings.maxVoices) return true;
    if (!settings.stealSelf || !oldest) return false;
    this.kill(oldest, SOUND_ENGINE.stealFade);
    return true;
  }

  private stealFor(weight: number): boolean {
    let quietest: SoundVoice | null = null;
    let quietestWeight = Infinity;
    for (const voice of this.voices) {
      if (voice.isLoop) continue;
      const { panner } = voice;
      const distance = panner
        ? this.distance({
            x: panner.positionX.value,
            y: panner.positionY.value,
            z: panner.positionZ.value,
          })
        : 0;
      const voiceWeight =
        voice.weight * SoundEngine.audibility(voice.settings, distance);
      if (voiceWeight < quietestWeight) {
        quietest = voice;
        quietestWeight = voiceWeight;
      }
    }
    if (!quietest || quietestWeight >= weight) return false;
    this.kill(quietest, SOUND_ENGINE.stealFade);
    return true;
  }

  private start(
    name: SoundName,
    path: string,
    buffer: AudioBuffer | null,
    position: SoundPosition | null,
    options: SoundOptions,
    weight: number,
    isLoop: boolean,
  ): SoundVoice | null {
    if (!buffer) return null;
    const { context } = this;
    const settings = this.settings(name);
    const at = context.currentTime + (options.delay ?? 0);

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = isLoop;
    source.playbackRate.value =
      (options.pitch ?? 1) *
      (1 + (Math.random() * 2 - 1) * settings.pitchJitter);

    const gain = context.createGain();
    const takeGain = this.takeGain(name, path);
    const volume =
      takeGain *
      (options.volume ?? 1) *
      (1 + (Math.random() * 2 - 1) * settings.volJitter);
    const fadeIn = options.fadeIn ?? (isLoop ? SOUND_ENGINE.loopFadeIn : 0);
    if (fadeIn > 0) {
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(volume, at + fadeIn);
    } else gain.gain.value = volume;

    let panner: PannerNode | null = null;
    let filter: BiquadFilterNode | null = null;
    let tail: AudioNode = gain;
    if (position) {
      filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      panner = context.createPanner();
      panner.panningModel = 'equalpower';
      panner.distanceModel = 'inverse';
      panner.refDistance = settings.refDist;
      panner.rolloffFactor = settings.rolloff;
      panner.maxDistance = settings.maxDist;
      panner.positionX.value = position.x;
      panner.positionY.value = position.y;
      panner.positionZ.value = position.z;
      filter.frequency.value = this.lowpass(settings, position);
      gain.connect(filter);
      filter.connect(panner);
      tail = panner;
    }
    source.connect(gain);
    const isWorldLoop =
      isLoop && settings.bus === 'effects' && !options.playsPaused;
    tail.connect(isWorldLoop ? this.worldLoops : this.buses[settings.bus]);

    const voice: SoundVoice = {
      name,
      path,
      takeGain,
      source,
      gain,
      panner,
      filter,
      settings,
      weight,
      start: at,
      isLoop,
    };
    source.start(at, isLoop ? Math.random() * buffer.duration : 0);
    source.onended = (): void => {
      this.voices.delete(voice);
      source.disconnect();
      gain.disconnect();
      filter?.disconnect();
      panner?.disconnect();
    };
    this.voices.add(voice);
    return voice;
  }
}
