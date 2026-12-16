import * as THREE from 'three';
import { REVA, REVA_FLIGHT } from '../../../Config/pets';
import type {
  BirdState,
  RevaEvents,
  RevaOrder,
  RevaSetup,
} from '../../../Types/pets';
import EventEmitter from '../../Core/EventEmitter';
import { disposeModel } from '../../Utils/disposeModel';
import BirdFlight from './BirdFlight';
import PetTorch from './PetTorch';
import RevaGuard from './RevaGuard';

export default class Reva {
  private readonly model: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly fly: THREE.AnimationAction | null;
  private readonly guard: RevaGuard;
  private clipState: BirdState | null;

  public readonly root: THREE.Group;
  public isOut: boolean;
  public readonly flight: BirdFlight;
  public readonly torch: PetTorch;
  public readonly events: EventEmitter<RevaEvents>;

  public constructor(setup: RevaSetup) {
    this.events = new EventEmitter();
    this.isOut = true;
    this.root = new THREE.Group();
    this.root.name = 'Reva';
    this.model = setup.model.scene;
    this.model.scale.setScalar(REVA.scale);
    this.model.traverse((child) => {
      if (child instanceof THREE.Mesh) child.castShadow = true;
    });
    this.root.add(this.model);
    setup.scene.add(this.root);

    this.mixer = new THREE.AnimationMixer(this.model);
    const clip = setup.model.animations[0];
    this.fly = clip ? this.mixer.clipAction(clip) : null;
    this.fly?.play();
    this.clipState = null;

    this.torch = new PetTorch({
      scene: setup.scene,
      model: setup.torchModel,
      bird: this.model,
      attach: REVA.torch,
    });
    this.flight = new BirdFlight(REVA_FLIGHT, setup.player, setup.bounds);
    this.flight.placeBeside();
    this.guard = new RevaGuard({
      config: REVA.guard,
      flight: this.flight,
      player: setup.player,
      bounds: setup.bounds,
      bats: setup.bats,
      events: this.events,
      recoverSpeed: REVA_FLIGHT.sprintSpeed,
    });
  }

  public get state(): BirdState {
    return this.flight.state;
  }

  public get order(): RevaOrder | null {
    return this.guard.order;
  }

  public get isAsking(): boolean {
    return this.guard.isAsking;
  }

  public answer(order: RevaOrder): void {
    this.guard.answer(order);
  }

  public setOut(isOut: boolean): void {
    if (isOut === this.isOut) return;
    this.isOut = isOut;
    this.root.visible = isOut;
    if (!isOut) this.torch.douse();
    if (isOut) this.flight.placeBeside();
  }

  public update(delta: number, hour: number): void {
    if (!this.isOut) return;
    this.guard.update(delta);
    const flight = this.flight;
    flight.update(delta);
    if (this.fly && flight.state !== this.clipState) {
      this.clipState = flight.state;
      this.fly.setEffectiveTimeScale(REVA.clipSpeed[flight.state]);
    }
    this.mixer.update(delta);
    const pose = flight.pose;
    this.model.position.copy(pose.position);
    this.model.rotation.set(0, pose.yaw, pose.roll);
    this.torch.update(delta, hour);
  }

  public destroy(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    this.root.removeFromParent();
    this.torch.destroy();
    disposeModel(this.model);
  }
}
