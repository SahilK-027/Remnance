import * as THREE from 'three';
import { AMBIENCE, MUSIC } from '../../Config/audio';
import { TERRAIN } from '../../Config/terrain';
import { WATER } from '../../Config/water';
import type {
  AmbienceLoop,
  AmbienceState,
  SoundName,
  SoundPosition,
} from '../../Types/audio';
import { rollRange } from '../Utils/random';
import type HeightField from '../World/Terrain/HeightField';
import type ForestCover from '../World/Trees/ForestCover';
import type World from '../World/World';
import type SoundEngine from './SoundEngine';
import type SoundLoop from './SoundLoop';

interface AmbienceChannel {
  sound: SoundLoop;
  weight: number;
  quiet: number; // s below the start weight
}

export default class AmbienceMixer {
  private static readonly LOOPS: readonly AmbienceLoop[] = [
    'forest_day',
    'forest_night',
    'deep_woods',
    'meadow',
    'lake_shore',
    'ocean',
    'mountain_wind',
    'winter',
    'eerie_mist',
    'rain_light',
    'rain_heavy',
    'rain_leaves',
    'wind_soft',
    'wind_gusts',
    'blizzard',
  ];

  private readonly sound: SoundEngine;
  private readonly world: World;
  private readonly channels: Map<AmbienceLoop, AmbienceChannel>;
  private readonly targets: Map<AmbienceLoop, number>;
  private untilEval: number; // s
  private storm: number; // s of heavy rain left after a strike
  private lastBolts: number;
  private birds: number; // songbird weight at the last evaluation
  private untilBird: number; // s
  private inyoAt: SoundPosition; // Inyo at the last evaluation
  private nightWeight: number; // night share at the last evaluation
  private untilHowl: number; // s

  public constructor(sound: SoundEngine, world: World) {
    this.sound = sound;
    this.world = world;
    this.channels = new Map();
    this.targets = new Map();
    this.untilEval = AMBIENCE.evalEvery;
    this.storm = 0;
    this.lastBolts = 0;
    this.birds = 0;
    this.untilBird = AMBIENCE.birdGap.min;
    this.inyoAt = { x: 0, y: 0, z: 0 };
    this.nightWeight = 0;
    this.untilHowl = AMBIENCE.howlGap.min;
  }

  public update(delta: number, state: AmbienceState): void {
    this.untilEval -= delta;
    if (this.untilEval > 0) return;
    const step = AMBIENCE.evalEvery - this.untilEval;
    this.untilEval = AMBIENCE.evalEvery;

    this.storm = Math.max(0, this.storm - step);
    this.setTargets(state);
    this.updateBirds(step, state.isThreatened);
    this.updateHowls(step, state.isThreatened);
    const duck = state.isThreatened ? AMBIENCE.dangerDuck : 1;
    const ease = 1 - Math.exp(-step / AMBIENCE.smooth);

    for (const name of AmbienceMixer.LOOPS) {
      const target = this.targets.get(name) ?? 0;
      let channel = this.channels.get(name);
      if (!channel) {
        if (target < AMBIENCE.startAt) continue;
        channel = {
          sound: this.sound.loop(name, { volume: 0, fadeIn: AMBIENCE.fadeIn }),
          weight: 0,
          quiet: 0,
        };
        this.channels.set(name, channel);
      }
      channel.weight += (target - channel.weight) * ease;
      if (channel.weight < AMBIENCE.startAt) {
        channel.quiet += step;
        if (channel.quiet > AMBIENCE.stopAfter) {
          channel.sound.stop(AMBIENCE.fadeOut);
          this.channels.delete(name);
          continue;
        }
      } else channel.quiet = 0;
      channel.sound.setVolume(channel.weight * duck, AMBIENCE.evalEvery);
    }
  }

  public destroy(): void {
    for (const channel of this.channels.values()) channel.sound.stop(0);
    this.channels.clear();
  }

  private static waterShare(
    heightField: HeightField,
    x: number,
    z: number,
  ): number {
    let wet = 0;
    for (let i = 0; i < AMBIENCE.waterProbes; i++) {
      const angle = (i / AMBIENCE.waterProbes) * Math.PI * 2;
      const height = heightField.getHeight(
        x + Math.cos(angle) * AMBIENCE.waterRing,
        z + Math.sin(angle) * AMBIENCE.waterRing,
      );
      if (height < WATER.level) wet++;
    }
    return wet / AMBIENCE.waterProbes;
  }

  private static openGround(cover: ForestCover, x: number, z: number): number {
    return 1 - cover.sampleCanopy(x, z);
  }

  private night(): number {
    const { hour } = this.world.dayNight;
    const { smoothstep } = THREE.MathUtils;
    return Math.min(
      1,
      smoothstep(hour, MUSIC.nightFrom - 0.5, MUSIC.nightFrom + 1) +
        (1 - smoothstep(hour, MUSIC.nightUntil - 1, MUSIC.nightUntil + 0.5)),
    );
  }

  private setTargets(state: AmbienceState): void {
    const { targets, world } = this;
    targets.clear();
    this.birds = 0;
    const { heightField, forestCover, weather } = world;
    if (!state.isActive || !heightField || !forestCover) return;

    const { smoothstep } = THREE.MathUtils;
    const { x, y, z } = state.position;
    const night = this.night();
    const winter = world.seasons.season === 'winter' ? 1 : 0;
    const deep = forestCover.sampleDeep(x, z);
    const open = AmbienceMixer.openGround(forestCover, x, z);
    const ground = heightField.getHeight(x, z);
    const altitude = smoothstep(
      Math.max(y, ground) / TERRAIN.maxHeight,
      0.45,
      0.85,
    );
    const water = AmbienceMixer.waterShare(heightField, x, z);
    const ocean = smoothstep(
      Math.hypot(x, z),
      TERRAIN.islandRadius - 110,
      TERRAIN.islandRadius - 30,
    );

    const land =
      THREE.MathUtils.clamp(1 - deep - altitude, 0, 1) * (1 - 0.6 * ocean);
    const meadow = smoothstep(open, 0.35, 0.75) * (1 - night);
    const bed = land * (1 - winter);
    targets.set('forest_day', bed * (1 - night) * (1 - meadow));
    targets.set('meadow', bed * meadow);
    targets.set('forest_night', bed * night);
    targets.set('winter', land * winter);
    targets.set('deep_woods', deep * (1 - altitude));
    targets.set('mountain_wind', altitude);
    targets.set('lake_shore', smoothstep(water, 0.05, 0.5) * (1 - ocean));
    targets.set('ocean', ocean);
    targets.set(
      'eerie_mist',
      Math.max(state.isSealed ? 0.7 : 0, world.bloodMoon.active ? 0.8 : 0),
    );

    const isRaining = weather?.isRaining ?? false;
    const isSnowing = weather?.isSnowing ?? false;
    const bolts = weather?.lightning.boltCount ?? 0;
    if (bolts > this.lastBolts) this.storm = AMBIENCE.stormHold;
    this.lastBolts = bolts;
    const isHeavy = isRaining && this.storm > 0;
    targets.set('rain_light', isRaining ? (isHeavy ? 0.4 : 1) : 0);
    targets.set('rain_heavy', isHeavy ? 1 : 0);
    targets.set(
      'rain_leaves',
      isRaining ? Math.min(1, deep + (1 - open) * 0.5) : 0,
    );
    targets.set('blizzard', isSnowing ? 0.4 + 0.6 * altitude : 0);
    const gust = Math.min(1, world.wind.gust);
    targets.set(
      'wind_soft',
      (1 - altitude) * (0.6 + 0.4 * night) * (isSnowing ? 0.3 : 1),
    );
    targets.set('wind_gusts', gust * (0.4 + 0.6 * altitude));

    const isQuietSky = isRaining || isSnowing || winter === 1;
    this.birds = isQuietSky
      ? 0
      : (targets.get('forest_day') ?? 0) + (targets.get('meadow') ?? 0);
    this.inyoAt = state.position;
    this.nightWeight = isRaining ? 0 : night;
  }

  private updateBirds(step: number, isThreatened: boolean): void {
    this.untilBird -= step;
    if (this.untilBird > 0) return;
    this.untilBird = rollRange(AMBIENCE.birdGap);
    if (this.birds < AMBIENCE.birdMin || isThreatened) return;
    this.callFrom('songbird', AMBIENCE.birdRing, AMBIENCE.birdLift, this.birds);
  }

  private updateHowls(step: number, isThreatened: boolean): void {
    this.untilHowl -= step;
    if (this.untilHowl > 0) return;
    this.untilHowl = rollRange(AMBIENCE.howlGap);
    if (this.nightWeight < AMBIENCE.howlMin || isThreatened) return;
    this.callFrom('wolf_pack_far', AMBIENCE.howlRing, 0, this.nightWeight);
  }

  private callFrom(
    name: SoundName,
    ring: readonly [number, number],
    lift: number,
    volume: number,
  ): void {
    const angle = Math.random() * Math.PI * 2;
    const distance = THREE.MathUtils.randFloat(ring[0], ring[1]);
    const { x, y, z } = this.inyoAt;
    this.sound.play(name, {
      position: {
        x: x + Math.cos(angle) * distance,
        y: y + lift,
        z: z + Math.sin(angle) * distance,
      },
      volume,
    });
  }
}
