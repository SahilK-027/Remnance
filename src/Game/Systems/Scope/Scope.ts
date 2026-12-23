import * as THREE from 'three';
import { SCOPE } from '../../../Config/scope';
import { WATER } from '../../../Config/water';
import type { MarkerPin } from '../../../Types/mainMap';
import type {
  ScopeEvents,
  ScopeSetup,
  ScopeViewer,
} from '../../../Types/scope';
import EventEmitter from '../../Core/EventEmitter';
import type Input from '../../Core/Input';
import type Pointer from '../../Core/Pointer';
import { frameShare } from '../../Utils/smoothing';
import type Markers from '../Markers/Markers';
import ScopeSpotter from './ScopeSpotter';

export default class Scope {
  private static readonly WHEEL_NOTCH = 100; // px

  private readonly input: Input;
  private readonly pointer: Pointer;
  private readonly player: ScopeViewer;
  private readonly world: ScopeSetup['world'];
  private readonly markers: Markers;
  private readonly spot: THREE.Vector3;
  private readonly toPin: THREE.Vector3;
  private readonly ahead: THREE.Vector3;
  private wantedZoom: number;
  private sinceRange: number;
  private isWanted: boolean;
  private wasLocked: boolean; // the pointer was locked last frame, so losing it means Esc
  private wasCarried: boolean; // on the horse or in the boat when it opened
  private lastHealth: number; // hearts and golden hearts last frame, a drop lowers the scope

  public readonly events: EventEmitter<ScopeEvents>;
  public readonly spotter: ScopeSpotter;
  public zoom: number;
  public distance: number | null; // m to what the reticle rests on, null for open sky
  public isHeatOn: boolean;
  public isViewing: boolean;
  public cover: number; // 0 clear to 1 black, hides the switch between views

  public constructor({
    input,
    pointer,
    player,
    world,
    markers,
    probe,
  }: ScopeSetup) {
    this.input = input;
    this.pointer = pointer;
    this.player = player;
    this.world = world;
    this.markers = markers;
    this.spot = new THREE.Vector3();
    this.toPin = new THREE.Vector3();
    this.ahead = new THREE.Vector3();
    this.events = new EventEmitter();
    this.spotter = new ScopeSpotter(probe);
    this.wantedZoom = SCOPE.zoom.start;
    this.isWanted = false;
    this.wasLocked = false;
    this.wasCarried = false;
    this.lastHealth = 0;
    this.zoom = SCOPE.zoom.start;
    this.sinceRange = Infinity;
    this.distance = null;
    this.isHeatOn = false;
    this.isViewing = false;
    this.cover = 0;
  }

  public get isActive(): boolean {
    return this.isWanted || this.isViewing;
  }

  public get zoomBar(): number {
    const { min, max, bars } = SCOPE.zoom;
    const reach = Math.log(this.wantedZoom / min) / Math.log(max / min);
    return 1 + Math.round(reach * (bars - 1));
  }

  public get canUse(): boolean {
    const { player } = this;
    return this.isUndisturbed && !player.isBowOut && !player.isControlLocked;
  }

  public open(): void {
    const { player } = this;
    if (this.isActive || !this.canUse) return;
    if (!player.isGrounded && !player.isCarried) return;
    this.isWanted = true;
    this.isHeatOn = false;
    this.zoom = SCOPE.zoom.start;
    this.wantedZoom = SCOPE.zoom.start;
    this.wasLocked = false;
    this.wasCarried = player.isCarried;
    this.lastHealth = this.health;
    player.isControlLocked = true;
    this.pointer.lock();
    this.events.emit('opened');
  }

  public close(): void {
    if (!this.isWanted) return;
    this.isWanted = false;
    this.pointer.unlock();
    if (!this.isViewing) this.player.isControlLocked = false;
    this.events.emit('closed');
  }

  public handleInput(camera: THREE.Camera): void {
    const { input, pointer } = this;
    const hasLostLock = this.wasLocked && !pointer.isLocked;
    this.wasLocked = pointer.isLocked;
    if (hasLostLock || input.wasPressed('scope') || input.wasPressed('menu'))
      this.close();
    if (!this.isWanted || !this.isViewing) return;
    if (pointer.wheel !== 0) this.turnZoom(pointer.wheel);
    if (input.wasPressed('heatView')) this.switchHeat();
    if (pointer.wasClicked('left')) this.mark(camera);
  }

  public pinSpot(pin: MarkerPin, out: THREE.Vector3): THREE.Vector3 {
    const ground = this.world.heightField?.getHeight(pin.x, pin.z) ?? 0;
    return out.set(pin.x, Math.max(ground, WATER.level), pin.z);
  }

  public pinInSight(camera: THREE.Camera): MarkerPin | null {
    const eye = camera.getWorldPosition(this.spot);
    camera.getWorldDirection(this.ahead);
    let nearest: MarkerPin | null = null;
    let nearestAngle: number = SCOPE.pickAngle / this.zoom;
    for (const pin of this.markers.pins) {
      if (pin.kind === 'food') continue;
      const angle = this.pinSpot(pin, this.toPin).sub(eye).angleTo(this.ahead);
      if (angle > nearestAngle) continue;
      nearest = pin;
      nearestAngle = angle;
    }
    return nearest;
  }

  public update(delta: number): void {
    if (this.isWanted) this.watchDanger();
    this.zoom +=
      (this.wantedZoom - this.zoom) * frameShare(SCOPE.zoom.smoothing, delta);
    if (this.isWanted === this.isViewing) {
      this.cover = Math.max(0, this.cover - delta / SCOPE.coverOut);
      return;
    }
    this.cover = Math.min(1, this.cover + delta / SCOPE.coverIn);
    if (this.cover < 1) return;
    this.isViewing = this.isWanted;
    this.player.root.visible = !this.isViewing;
    if (!this.isViewing) this.player.isControlLocked = false;
  }

  public readRange(camera: THREE.Camera, delta: number): void {
    if (!this.isViewing) {
      this.sinceRange = Infinity;
      this.spotter.clear();
      return;
    }
    this.sinceRange += delta;
    if (this.sinceRange < SCOPE.rangeEvery) return;
    this.sinceRange = 0;
    const spot = this.world.sightPoint(camera, SCOPE.range, this.spot);
    this.distance =
      spot?.distanceTo(camera.getWorldPosition(this.ahead)) ?? null;
    this.spotter.look(camera, this.zoom);
  }

  public destroy(): void {
    this.pointer.unlock();
    this.events.destroy();
  }

  private get isUndisturbed(): boolean {
    const { player } = this;
    return !player.isSwimming && !player.isGliding && !player.isDowned;
  }

  private get health(): number {
    return this.player.hearts + this.player.goldHearts;
  }

  private watchDanger(): void {
    const { health } = this;
    const isUnseated = this.player.isCarried !== this.wasCarried;
    if (!this.isUndisturbed || isUnseated || health < this.lastHealth)
      this.close();
    this.lastHealth = health;
  }

  private turnZoom(wheel: number): void {
    const { min, max, bars } = SCOPE.zoom;
    const perNotch = (max / min) ** (1 / (bars - 1));
    const before = this.zoomBar;
    this.wantedZoom = THREE.MathUtils.clamp(
      this.wantedZoom * perNotch ** (-wheel / Scope.WHEEL_NOTCH),
      min,
      max,
    );
    if (this.zoomBar !== before) this.events.emit('zoomed');
  }

  private switchHeat(): void {
    this.isHeatOn = !this.isHeatOn;
    this.events.emit('heatSwitched', this.isHeatOn);
  }

  private mark(camera: THREE.Camera): void {
    const pin = this.pinInSight(camera);
    if (pin) {
      this.markers.remove(pin);
      this.events.emit('marked');
      return;
    }
    const spot = this.world.sightPoint(camera, SCOPE.range, this.spot);
    if (!spot) this.events.emit('missed', 'nothing');
    else if (this.markers.place(spot.x, spot.z)) this.events.emit('marked');
    else this.events.emit('missed', 'full');
  }
}
