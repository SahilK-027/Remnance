import * as THREE from 'three';
import { MAVI, MAVI_FLIGHT } from '../../../Config/pets';
import type {
  BirdState,
  FoodFind,
  MaviEvents,
  MaviSetup,
} from '../../../Types/pets';
import EventEmitter from '../../Core/EventEmitter';
import { disposeModel } from '../../Utils/disposeModel';
import BirdFlight from './BirdFlight';
import BoneSteering from './BoneSteering';
import MaviForager from './MaviForager';
import PetTorch from './PetTorch';

export default class Mavi {
  private readonly player: MaviSetup['player'];
  private readonly model: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly fly: THREE.AnimationAction | null;
  private readonly steering: BoneSteering;
  private readonly forager: MaviForager;
  private clipState: BirdState | null;

  public readonly root: THREE.Group;
  public isOut: boolean;
  public readonly flight: BirdFlight;
  public readonly torch: PetTorch;
  public readonly events: EventEmitter<MaviEvents>;

  public constructor(setup: MaviSetup) {
    this.player = setup.player;
    this.events = new EventEmitter();
    this.isOut = true;
    this.root = new THREE.Group();
    this.root.name = 'Mavi';
    this.model = setup.model.scene;
    this.model.scale.setScalar(MAVI.scale);
    this.model.traverse((child) => {
      if (child instanceof THREE.Mesh) child.castShadow = true;
    });
    this.root.add(this.model);
    setup.scene.add(this.root);

    this.mixer = new THREE.AnimationMixer(this.model);
    const clip =
      THREE.AnimationClip.findByName(setup.model.animations, MAVI.clip) ??
      setup.model.animations[0];
    this.fly = clip ? this.mixer.clipAction(clip) : null;
    this.fly?.play();
    this.clipState = null;

    this.torch = new PetTorch({
      scene: setup.scene,
      model: setup.torchModel,
      bird: this.model,
      attach: MAVI.torch,
    });
    this.flight = new BirdFlight(MAVI_FLIGHT, setup.player, setup.bounds);
    this.flight.placeBeside();
    this.steering = new BoneSteering(this.model, MAVI.steering);
    this.forager = new MaviForager({
      config: MAVI.forager,
      forage: setup.forage,
      events: this.events,
      healthShare: setup.healthShare,
      carried: setup.carried,
      isOpen: setup.isOpen,
      isIndoors: setup.isIndoors,
      isMarked: setup.isMarked,
    });
  }

  public get state(): BirdState {
    return this.flight.state;
  }

  public get find(): FoodFind | null {
    return this.forager.find;
  }

  public get secondsToLook(): number {
    return this.forager.secondsToLook;
  }

  public lookForFood(): void {
    this.forager.lookNow();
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
    const flight = this.flight;
    flight.update(delta);
    if (this.fly && flight.state !== this.clipState) {
      this.clipState = flight.state;
      this.fly.setEffectiveTimeScale(MAVI.clipSpeed[flight.state]);
    }
    this.mixer.update(delta);
    const pose = flight.pose;
    this.model.position.copy(pose.position);
    this.model.rotation.set(pose.pitch, pose.yaw, pose.roll);
    this.steering.update(delta, pose);
    this.forager.update(delta, this.player.position);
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
