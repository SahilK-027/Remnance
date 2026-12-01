import * as THREE from 'three';
import { START_ASSETS } from '../Config/assets';
import { KEY_BINDINGS } from '../Config/input';
import Assets from './Core/Assets';
import Camera from './Core/Camera';
import GpuTimer from './Core/GpuTimer';
import Input from './Core/Input';
import Pause from './Core/Pause';
import Physics from './Core/Physics/Physics';
import Pointer from './Core/Pointer';
import Quality from './Core/Quality';
import Renderer from './Core/Renderer';
import Time from './Core/Time';
import Viewport from './Core/Viewport';
import type Debug from './Debug/Debug';
import Player from './Entities/Player/Player';
import PostFx from './PostFx/PostFx';
import Save from './Save/Save';
import Blackout from './UI/Blackout/Blackout';
import World from './World/World';

export default class Game {
  private static readonly TIME_SAVE_INTERVAL = 1; // s

  private readonly time: Time;
  private readonly save: Save;
  private readonly renderer: Renderer;
  private readonly quality: Quality;
  private readonly viewport: Viewport;
  private readonly input: Input;
  private readonly pointer: Pointer;
  private readonly pause: Pause;
  private readonly assets: Assets;
  private readonly camera: Camera;
  private readonly physics: Physics;
  private readonly world: World;
  private readonly postFx: PostFx;
  private readonly emptyFocus: THREE.Vector3; // camera and light target before Inyo exists
  private player: Player | null;
  private readonly blackout: Blackout;
  private debug: Debug | null;
  private gpuTimer: GpuTimer | null; // debug only
  private gameDestroyed: boolean;
  private sinceTimeSave: number; // s since world time was handed to the save

  public constructor(canvas: HTMLCanvasElement) {
    this.time = new Time();
    this.save = new Save();
    this.renderer = new Renderer(canvas);
    this.quality = new Quality(
      this.renderer.context,
      this.save.get('settings'),
    );
    this.viewport = new Viewport(this.resize, this.quality.tierConfig);
    this.input = new Input(KEY_BINDINGS);
    this.pointer = new Pointer(canvas);
    this.pause = new Pause();
    this.assets = new Assets(this.renderer.instance);
    this.camera = new Camera(this.pointer);
    this.physics = new Physics();
    this.world = new World();
    this.postFx = new PostFx(
      this.renderer.instance,
      this.world.scene,
      this.camera.instance,
    );
    this.emptyFocus = new THREE.Vector3();
    this.player = null;
    this.blackout = new Blackout();
    this.debug = null;
    this.gpuTimer = null;
    this.gameDestroyed = false;
    this.sinceTimeSave = 0;
    this.world.restoreTime(this.save.get('time'));

    this.resize();
    this.setPause();
    this.setQuality();
    this.renderer.setAnimationLoop(this.update);
    this.setAssets();
    this.setDebug();
  }

  public destroy(): void {
    this.gameDestroyed = true;
    this.debug?.destroy();
    this.save.set('time', this.world.timeSnapshot());
    this.save.destroy();
    this.viewport.destroy();
    this.input.destroy();
    this.pointer.destroy();
    this.pause.destroy();
    this.player?.destroy();
    this.world.destroy();
    this.postFx.destroy();
    this.blackout.destroy();
    this.gpuTimer?.destroy();
    this.physics.destroy();
    this.assets.destroy();
    this.renderer.destroy();
  }

  private readonly resize = (): void => {
    const { width, height, dpr } = this.viewport;
    this.camera.resize(width, height);
    this.renderer.resize(width, height, dpr);
    this.postFx.resize(width, height);
    this.world.resize(height, dpr);
    if (this.pause.isPaused) this.render();
  };

  private readonly applyQuality = (): void => {
    this.viewport.setDprLimit(this.quality.tierConfig);
    this.world.setFoliage(this.quality.foliage);
    this.save.set('settings', this.quality.snapshot);
  };

  private readonly update = (timestamp: number): void => {
    this.quality.update(
      timestamp,
      this.player !== null && !this.pause.isPaused && !document.hidden,
    );
    if (!this.time.update(timestamp)) return;
    const delta = this.time.delta;
    for (let i = 0; i < this.time.fixedSteps; i++) {
      this.player?.fixedUpdate(this.camera.yaw, this.time.fixedDelta);
      this.physics.step(this.time.fixedDelta);
    }
    this.player?.update(this.time.alpha, delta);
    const focus = this.player?.position ?? this.emptyFocus;
    this.camera.update(delta, focus, this.world.heightField);
    this.world.update(focus, this.camera.instance, delta);
    if (this.player) {
      this.world.trackFeet(
        focus,
        this.camera.instance,
        this.player.isGrounded && this.player.isMoving,
        delta,
      );
      this.world.updateWeather(this.player, this.camera.instance, delta);
    }
    this.updatePostFx(delta);
    this.saveTime(delta);
    this.save.update(delta);
    this.blackout.update(this.player?.darkness ?? 0);
    this.render();
    this.input.clear();
    this.pointer.clear();
  };

  private updatePostFx(delta: number): void {
    this.postFx.update(
      delta,
      this.world.dayNight.current.skyColor,
      this.player?.isTryingToSprintOnLand ?? false,
    );
    this.camera.setFovBoost(this.postFx.fovBoost);
  }

  private saveTime(delta: number): void {
    this.sinceTimeSave += delta;
    if (this.sinceTimeSave < Game.TIME_SAVE_INTERVAL) return;
    this.sinceTimeSave = 0;
    this.save.set('time', this.world.timeSnapshot());
  }

  private render(): void {
    this.gpuTimer?.begin();
    this.renderer.beginFrame();
    this.world.prepareRender(this.renderer.instance, this.camera.instance);
    this.postFx.render(this.time.delta);
    this.gpuTimer?.end();
  }

  private setPause(): void {
    this.pause.setPauseOnBlur(this.save.get('settings').pauseOnBlur);
    this.pause.events.on('paused', () => {
      this.time.pause();
    });
    this.pause.events.on('resumed', () => {
      this.time.resume();
      this.input.clear();
      this.pointer.clear();
    });
  }

  private setQuality(): void {
    this.quality.events.on('changed', this.applyQuality);
  }

  private setAssets(): void {
    Promise.all([this.assets.load(START_ASSETS), this.physics.load()])
      .then(() => {
        if (this.gameDestroyed) return;
        this.world.load(this.assets, this.physics);
        this.world.setFoliage(this.quality.foliage);
        this.world.scene.add(this.physics.group);
        this.player = this.createPlayer();
        this.world.water?.reflection.tag(this.player.root);
        this.world.water?.waterline.attach(this.player.root);
        this.world.attachFog();
        if (this.world.sky) this.postFx.attachSun(this.world.sky.sun);
        this.debug?.addPlayer(this.player);
      })
      .catch(console.error);
  }

  private createPlayer(): Player {
    const { heightField } = this.world;
    if (!heightField) throw new Error('Inyo needs the loaded terrain');

    return new Player({
      scene: this.world.scene,
      physics: this.physics,
      heightField,
      input: this.input,
      model: this.assets.get('inyoModel'),
      spawn: new THREE.Vector3(0, heightField.getHeight(0, 0), 0),
    });
  }

  private setDebug(): void {
    const mode = new URLSearchParams(window.location.search).get('mode');
    if (mode === 'debug') this.loadDebug().catch(console.error);
  }

  private async loadDebug(): Promise<void> {
    const { default: Debug } = await import('./Debug/Debug');
    if (this.gameDestroyed) return;

    this.gpuTimer = new GpuTimer(this.renderer.context);
    this.debug = new Debug({
      time: this.time,
      save: this.save,
      quality: this.quality,
      viewport: this.viewport,
      gpuTimer: this.gpuTimer,
      input: this.input,
      pointer: this.pointer,
      pause: this.pause,
      assets: this.assets,
      renderer: this.renderer,
      postFx: this.postFx,
      physics: this.physics,
      world: this.world,
    });
    if (this.player) this.debug.addPlayer(this.player);
  }
}
