import { KEY_BINDINGS } from '../Config/input';
import { QUALITY_TIERS } from '../Config/quality';
import Camera from './Core/Camera';
import Input from './Core/Input';
import Renderer from './Core/Renderer';
import Time from './Core/Time';
import Viewport from './Core/Viewport';
import type Debug from './Debug/Debug';
import World from './World/World';

export default class Game {
  private readonly time: Time;
  private readonly viewport: Viewport;
  private readonly input: Input;
  private readonly renderer: Renderer;
  private readonly camera: Camera;
  private readonly world: World;
  private debug: Debug | null;
  private gameDestroyed: boolean;

  public constructor(canvas: HTMLCanvasElement) {
    this.time = new Time();
    this.viewport = new Viewport(this.resize, QUALITY_TIERS.high);
    this.input = new Input(KEY_BINDINGS);
    this.renderer = new Renderer(canvas);
    this.camera = new Camera();
    this.world = new World();
    this.debug = null;
    this.gameDestroyed = false;

    this.resize();
    this.renderer.setAnimationLoop(this.update);
    this.setDebug();
  }

  public destroy(): void {
    this.gameDestroyed = true;
    this.debug?.destroy();
    this.viewport.destroy();
    this.input.destroy();
    this.world.destroy();
    this.renderer.destroy();
  }

  private readonly resize = (): void => {
    const { width, height, dpr } = this.viewport;
    this.camera.resize(width, height);
    this.renderer.resize(width, height, dpr);
  };

  private readonly update = (timestamp: number): void => {
    if (!this.time.update(timestamp)) return;
    const delta = this.time.delta;
    this.world.update(delta);
    this.renderer.render(this.world.scene, this.camera.instance);
    this.input.update();
  };

  private setDebug(): void {
    const mode = new URLSearchParams(window.location.search).get('mode');
    if (mode === 'debug') this.loadDebug().catch(console.error);
  }

  private async loadDebug(): Promise<void> {
    const { default: Debug } = await import('./Debug/Debug');
    if (this.gameDestroyed) return;

    this.debug = new Debug({
      time: this.time,
      input: this.input,
      renderer: this.renderer,
    });
  }
}
