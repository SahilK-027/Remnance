import * as THREE from 'three';
import { CALENDAR } from '../../../Config/calendar';
import { SEASONS } from '../../../Config/seasons';
import { WEATHER } from '../../../Config/weather';
import type { DayPhase } from '../../../Types/dayNight';
import type { Season } from '../../../Types/seasons';
import type {
  RainbowSave,
  WeatherFrame,
  WeatherPlayer,
  WeatherSystems,
} from '../../../Types/weather';
import type { WindState } from '../../../Types/wind';
import { stepToward } from '../../Utils/smoothing';
import type Calendar from '../Seasons/Calendar';
import type Seasons from '../Seasons/Seasons';
import type TerrainMaterial from '../Terrain/TerrainMaterial';
import type SnowCover from '../Trails/SnowCover';
import type Water from '../Water/Water';
import type Wind from '../Wind/Wind';
import type WindLines from '../WindLines/WindLines';
import FallingLeaves from './FallingLeaves';
import Lightning from './Lightning';
import Mist from './Mist';
import Rain from './Rain';
import Rainbow from './Rainbow';
import Snowfall from './Snowfall';
import Splashes from './Splashes';

export default class Weather {
  private static readonly HOURS_PER_DAY = 24;
  private static readonly SIGNAL_STEP = 0.01; // change before rain or ice is pushed again

  private readonly calendar: Calendar;
  private readonly seasons: Seasons;
  private readonly water: Water;
  private readonly terrainMaterial: TerrainMaterial;
  private readonly wind: Wind;
  private readonly windLines: WindLines;
  private readonly snowCover: SnowCover;
  private readonly windVelocity: THREE.Vector2;
  private readonly lastFocus: THREE.Vector3;
  private readonly cameraPosition: THREE.Vector3;
  private lastHour: number | null;
  private lastPhase: DayPhase | null;
  private wasRaining: boolean;
  private wasFalling: boolean;
  private wasSnowing: boolean;
  private sentRain: number;
  private sentIce: number;
  private rainbowYear: number;
  private lastYaw: number;

  public readonly group: THREE.Group;
  public readonly rain: Rain;
  public readonly snowfall: Snowfall;
  public readonly splashes: Splashes;
  public readonly rainbow: Rainbow;
  public readonly lightning: Lightning;
  public readonly mist: Mist;
  public readonly leaves: FallingLeaves;
  public season: Season;
  public ice: number;
  public targetIce: number;

  public constructor(systems: WeatherSystems) {
    this.calendar = systems.calendar;
    this.seasons = systems.seasons;
    this.water = systems.water;
    this.terrainMaterial = systems.terrainMaterial;
    this.wind = systems.wind;
    this.windLines = systems.windLines;
    this.snowCover = systems.snowCover;
    this.windVelocity = new THREE.Vector2();
    this.lastFocus = new THREE.Vector3();
    this.cameraPosition = new THREE.Vector3();
    this.rain = new Rain();
    this.snowfall = new Snowfall();
    this.splashes = new Splashes();
    this.rainbow = new Rainbow();
    this.lightning = new Lightning(systems.heightField);
    this.mist = new Mist(systems.heightField, systems.mistTexture, systems.sky);
    this.leaves = new FallingLeaves(systems.heightField, systems.trees);
    this.group = new THREE.Group();
    this.group.add(
      this.rain.mesh,
      this.snowfall.mesh,
      this.splashes.mesh,
      this.rainbow.mesh,
      this.lightning.group,
      this.mist.mesh,
      this.leaves.mesh,
      this.leaves.burst.mesh,
    );
    this.lastHour = null;
    this.lastPhase = null;
    this.wasRaining = false;
    this.wasFalling = false;
    this.wasSnowing = false;
    this.sentRain = -1;
    this.sentIce = -1;
    this.rainbowYear = 0;
    this.lastYaw = 0;
    this.season = systems.calendar.season;
    this.ice = 0;
    this.targetIce = 0;

    this.seasons.events.on('transitionComplete', this.onTransitionComplete);
  }

  public get isRaining(): boolean {
    return this.rain.falling;
  }

  public get isSnowing(): boolean {
    return this.snowfall.falling;
  }

  public get fireDamp(): number {
    const { rainFull, snowFull, snowShare } = WEATHER.fireDamp;
    const rain = Math.min(this.rain.intensity / rainFull, 1);
    const snow = Math.min(this.snowfall.intensity / snowFull, 1) * snowShare;
    return Math.max(rain, snow);
  }

  public get rainbowSave(): RainbowSave {
    return { year: this.rainbowYear, count: this.rainbow.count };
  }

  public restoreRainbows(saved: RainbowSave | null): void {
    if (!saved) return;
    this.rainbowYear = saved.year;
    this.rainbow.count = saved.count;
  }

  public start(phase: DayPhase, focus: THREE.Vector3): void {
    this.applySeason(this.calendar.season, phase, focus);
    if (this.season === 'winter') this.ice = 1;
    this.sentIce = -1;
  }

  public applySeason(
    season: Season,
    phase: DayPhase,
    focus: THREE.Vector3,
  ): void {
    this.season = season;
    this.mist.applyPhase(SEASONS.looks[season].mist[phase]);
    if (season === 'rain') {
      this.rain.enable();
      this.openRainbowYear();
      this.lightning.enable();
    } else {
      this.disableRain();
      this.rainbow.stop();
      this.lightning.disable();
    }
    if (season === 'winter') {
      this.snowfall.enable();
      this.snowCover.enable();
      this.targetIce = 1;
    } else {
      this.snowfall.disable();
      this.snowCover.disable();
      this.targetIce = 0;
      this.resetWind();
    }
    this.leaves.setSeason(season);
    if (season === 'autumn') this.leaves.enable(focus);
    else this.leaves.disable();
  }

  public forceRainbow(): void {
    this.rainbow.start(this.lastHour ?? 0, this.lastYaw, this.cameraPosition);
  }

  public forceStrike(): void {
    this.lightning.strike(this.lastFocus, this.lastYaw);
    this.lightning.schedule();
  }

  public viewFrom(camera: THREE.Camera): void {
    this.mist.face(camera);
    this.rainbow.follow(camera.getWorldPosition(this.cameraPosition));
  }

  public update(
    frame: WeatherFrame,
    player: WeatherPlayer,
    phase: DayPhase,
    wind: WindState,
  ): void {
    const { hour, delta, preset, focus, camera } = frame;
    const deltaHours = this.hoursSince(hour);
    const previousHour = this.lastHour ?? hour;
    this.lastHour = hour;
    this.lastFocus.copy(focus);
    this.lastYaw = player.root.rotation.y;
    camera.getWorldPosition(this.cameraPosition);
    this.updateIce(delta);
    if (phase !== this.lastPhase) {
      this.lastPhase = phase;
      this.mist.applyPhase(SEASONS.looks[this.season].mist[phase]);
    }
    this.windVelocity.copy(wind.direction).multiplyScalar(wind.speed);
    this.updateRain(frame, player, deltaHours);
    this.mist.update(
      focus,
      camera,
      preset.mistColor,
      frame.fogColor,
      wind,
      delta,
    );
    this.lightning.update(focus, player.root.rotation.y, delta);
    this.updateRainbow(frame, previousHour, deltaHours, player.root.rotation.y);
    this.updateSnow(frame, deltaHours);
    this.leaves.update(focus, wind, delta);
    this.windLines.setWeather(this.rain.intensity, this.snowfall.intensity);
  }

  public resize(height: number, dpr: number): void {
    this.leaves.resize(height, dpr);
  }

  public destroy(): void {
    this.seasons.events.off('transitionComplete', this.onTransitionComplete);
    this.rain.destroy();
    this.snowfall.destroy();
    this.splashes.destroy();
    this.rainbow.destroy();
    this.lightning.destroy();
    this.mist.destroy();
    this.leaves.destroy();
    this.group.removeFromParent();
  }

  private readonly onTransitionComplete = ({
    season,
  }: {
    season: Season;
  }): void => {
    this.applySeason(season, this.lastPhase ?? 'day', this.lastFocus);
  };

  private hoursSince(hour: number): number {
    if (this.lastHour === null) return 0;
    let deltaHours = hour - this.lastHour;
    if (deltaHours < 0) deltaHours += Weather.HOURS_PER_DAY;
    return deltaHours;
  }

  private updateIce(delta: number): void {
    if (Math.abs(this.ice - this.targetIce) > 0.001) {
      this.ice = stepToward(this.ice, this.targetIce, WEATHER.iceSpeed * delta);
    }
    if (Math.abs(this.ice - this.sentIce) <= Weather.SIGNAL_STEP) return;
    this.water.setIce(this.ice);
    this.sentIce = this.ice;
  }

  private updateRain(
    frame: WeatherFrame,
    player: WeatherPlayer,
    deltaHours: number,
  ): void {
    const { rain } = this;
    if (this.season === 'rain') rain.updateTiming(deltaHours);
    if (rain.falling !== this.wasFalling) {
      this.wasFalling = rain.falling;
      if (rain.falling) this.wind.setRain(WEATHER.rain.windInfluence);
      else this.resetWind();
    }
    rain.update(frame.focus, frame.preset, frame.delta);
    const intensity = rain.intensity;
    if (Math.abs(intensity - this.sentRain) > Weather.SIGNAL_STEP) {
      this.water.setRain(intensity);
      this.terrainMaterial.setRain(intensity);
      this.sentRain = intensity;
    }
    this.splashes.enabled = rain.falling;
    this.splashes.update(player, frame.delta);
  }

  private updateRainbow(
    frame: WeatherFrame,
    previousHour: number,
    deltaHours: number,
    yaw: number,
  ): void {
    const { rainbow } = this;
    const { hour } = frame;
    const raining = this.rain.falling;
    const inWindow = rainbow.inWindow(hour);
    if (this.season === 'rain') {
      const windowOpened = inWindow && !rainbow.inWindow(previousHour);
      const rainStopped = inWindow && this.wasRaining && !raining;
      const lastDay = this.calendar.dayInSeason >= CALENDAR.daysPerSeason;
      if (
        (windowOpened || rainStopped) &&
        !rainbow.active &&
        rainbow.allowed(
          raining,
          this.wasRaining || rainStopped,
          hour,
          rainbow.count === 0 && lastDay,
        )
      ) {
        rainbow.start(hour, yaw, this.cameraPosition);
      }
      if (rainbow.active) rainbow.updateTiming(deltaHours);
      this.wasRaining = raining;
    }
    if (rainbow.active && !inWindow) rainbow.stop();
    rainbow.light(hour, frame.preset, this.rain.intensity);
    rainbow.update(this.cameraPosition, frame.delta);
  }

  private updateSnow(frame: WeatherFrame, deltaHours: number): void {
    const { snowfall } = this;
    if (this.season === 'winter') snowfall.updateTiming(deltaHours);
    if (snowfall.falling !== this.wasSnowing) {
      this.wasSnowing = snowfall.falling;
      if (snowfall.falling) this.wind.setSnow(WEATHER.snowfall.windInfluence);
      else this.resetWind();
    }
    snowfall.update(frame.focus, frame.preset, this.windVelocity, frame.delta);
  }

  private disableRain(): void {
    this.rain.disable();
    this.lightning.disable();
    this.splashes.enabled = false;
    this.water.setRain(0);
    this.terrainMaterial.setRain(0);
    this.sentRain = 0;
    this.resetWind();
  }

  private openRainbowYear(): void {
    const year = this.calendar.year;
    if (this.rainbowYear === year) return;
    this.rainbowYear = year;
    this.rainbow.count = 0;
  }

  private resetWind(): void {
    this.wind.setRain(0);
    this.wind.setSnow(0);
  }
}
