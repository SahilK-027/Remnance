import { QUALITY_TIERS } from '../Config/quality';
import Camera from './Core/Camera';
import Renderer from './Core/Renderer';
import Time from './Core/Time';
import Viewport from './Core/Viewport';
import World from './World/World';

export default class Game {
  private readonly time: Time;
  private readonly viewport: Viewport;
  private readonly renderer: Renderer;
  private readonly camera: Camera;
  private readonly world: World;

  public constructor(canvas: HTMLCanvasElement) {
    this.time = new Time();
    this.viewport = new Viewport(this.resize, QUALITY_TIERS.high);
    this.renderer = new Renderer(canvas);
    this.camera = new Camera();
    this.world = new World();

    this.resize();
    this.renderer.setAnimationLoop(this.update);
  }

  public destroy(): void {
    this.viewport.destroy();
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
  };
}
