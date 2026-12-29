import * as THREE from 'three';
import { MAVI, MAVI_FLIGHT } from '../../../Config/pets';
import type {
  BirdClip,
  BirdState,
  FoodFind,
  MaviEvents,
  MaviSetup,
} from '../../../Types/pets';
import EventEmitter from '../../Core/EventEmitter';
import { disposeModel } from '../../Utils/disposeModel';
import BirdClips from './BirdClips';
import BirdFlight from './BirdFlight';
import BoneSteering from './BoneSteering';
import MaviForager from './MaviForager';
import WingBeat from './WingBeat';

export default class Mavi {
  private readonly player: MaviSetup['player'];
  private readonly model: THREE.Object3D;
  private readonly clips: BirdClips;
  private readonly steering: BoneSteering;
  private readonly wingBeat: WingBeat;
  private readonly forager: MaviForager;

  public readonly root: THREE.Group;
  public isOut: boolean;
  public readonly flight: BirdFlight;
  public readonly events: EventEmitter<MaviEvents>;

  public constructor(setup: MaviSetup) {
    this.player = setup.player;
    this.events = new EventEmitter();
    this.isOut = true;
    this.root = new THREE.Group();
    this.root.name = 'Mavi';
    this.model = setup.model.scene;
    this.model.scale.setScalar(MAVI.scale);
    this.model.rotation.order = 'YXZ';
    this.model.traverse((child) => {
      if (child instanceof THREE.Mesh) child.castShadow = true;
    });
    this.root.add(this.model);
    setup.scene.add(this.root);

    this.flight = new BirdFlight(
      MAVI_FLIGHT,
      setup.player,
      setup.bounds,
      setup.fightView,
    );
    this.flight.placeBeside();
    this.clips = new BirdClips(
      this.model,
      setup.model.animations,
      MAVI.clipEase,
      MAVI.clips.following.name,
    );
    this.steering = new BoneSteering(this.model, MAVI.steering);
    this.wingBeat = new WingBeat(this.model, MAVI.wingBeat);
    this.forager = new MaviForager({
      config: MAVI.forager,
      forage: setup.forage,
      events: this.events,
      healthShare: setup.healthShare,
      carried: setup.carried,
      isOpen: setup.isOpen,
      isIndoors: setup.isIndoors,
    });
  }

  public get bodies(): readonly THREE.Object3D[] {
    return this.isOut ? [this.model] : [];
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
    if (isOut) this.flight.placeBeside();
  }

  public update(delta: number): void {
    if (!this.isOut) return;
    const flight = this.flight;
    flight.update(delta);
    this.clips.update(delta, this.chooseClip());
    const pose = flight.pose;
    this.model.position.copy(pose.position);
    this.model.rotation.set(pose.pitch, pose.yaw, pose.roll);
    this.steering.update(delta, pose);
    if (this.wingBeat.update()) this.events.emit('flapped', pose.position);
    this.forager.update(delta, this.player.position);
  }

  public destroy(): void {
    this.clips.destroy();
    this.root.removeFromParent();
    disposeModel(this.model);
  }

  private chooseClip(): BirdClip {
    return MAVI.clips[this.flight.isGliding ? 'gliding' : this.flight.state];
  }
}
