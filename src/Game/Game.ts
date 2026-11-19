import Camera from './Core/Camera';
import Renderer from './Core/Renderer';
import Time from './Core/Time';
import World from './World/World';

/** Creates every system, wires them together and runs the frame loop. */
export default class Game {
  private readonly time: Time;
  private readonly renderer: Renderer;
  private readonly camera: Camera;
  private readonly world: World;

  public constructor(canvas: HTMLCanvasElement) {
    this.time = new Time();
    this.renderer = new Renderer(canvas);
    this.camera = new Camera();
    this.world = new World();

    this.resize();
    window.addEventListener('resize', this.resize);
    this.renderer.setAnimationLoop(this.update);
  }

  public destroy(): void {
    window.removeEventListener('resize', this.resize);
    this.world.destroy();
    this.time.destroy();
    this.renderer.destroy();
  }

  private readonly resize = (): void => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio, 2);
    this.camera.resize(width, height);
    this.renderer.resize(width, height, dpr);
  };

  private readonly update = (time: number): void => {
    this.time.update(time);
    const delta = this.time.delta;
    this.world.update(delta);
    this.renderer.render(this.world.scene, this.camera.instance);
  };
}
