import * as THREE from 'three';
import { REVA, REVA_FLIGHT } from '../../../Config/pets';
import type {
  BirdClip,
  BirdState,
  RevaEvents,
  RevaOrder,
  RevaSetup,
} from '../../../Types/pets';
import EventEmitter from '../../Core/EventEmitter';
import { disposeModel } from '../../Utils/disposeModel';
import BirdClips from './BirdClips';
import BirdFlight from './BirdFlight';
import BoneSteering from './BoneSteering';
import RevaGuard from './RevaGuard';
import WingBeat from './WingBeat';

export default class Reva {
  private readonly model: THREE.Object3D;
  private readonly clips: BirdClips;
  private readonly steering: BoneSteering;
  private readonly wingBeat: WingBeat;
  private readonly guard: RevaGuard;

  public readonly root: THREE.Group;
  public isOut: boolean;
  public readonly flight: BirdFlight;
  public readonly events: EventEmitter<RevaEvents>;

  public constructor(setup: RevaSetup) {
    this.events = new EventEmitter();
    this.isOut = true;
    this.root = new THREE.Group();
    this.root.name = 'Reva';
    this.model = setup.model.scene;
    this.model.scale.setScalar(REVA.scale);
    this.model.rotation.order = 'YXZ';
    this.model.traverse((child) => {
      if (child instanceof THREE.Mesh) child.castShadow = true;
    });
    this.root.add(this.model);
    setup.scene.add(this.root);

    this.flight = new BirdFlight(
      REVA_FLIGHT,
      setup.player,
      setup.bounds,
      setup.fightView,
    );
    this.flight.placeBeside();
    this.clips = new BirdClips(
      this.model,
      setup.model.animations,
      REVA.clipEase,
      REVA.clips.following.name,
    );
    this.steering = new BoneSteering(this.model, REVA.steering);
    this.wingBeat = new WingBeat(this.model, REVA.wingBeat);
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

  public get bodies(): readonly THREE.Object3D[] {
    return this.isOut ? [this.model] : [];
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
    if (isOut) this.flight.placeBeside();
  }

  public update(delta: number): void {
    if (!this.isOut) return;
    this.guard.update(delta);
    const flight = this.flight;
    flight.update(delta);
    this.strikeInTime();
    this.clips.update(delta, this.chooseClip());
    const pose = flight.pose;
    this.model.position.copy(pose.position);
    this.model.rotation.set(pose.pitch, pose.yaw, pose.roll);
    this.steering.update(delta, pose);
    if (this.wingBeat.update()) this.events.emit('flapped', pose.position);
  }

  public destroy(): void {
    this.clips.destroy();
    this.root.removeFromParent();
    disposeModel(this.model);
  }

  private strikeInTime(): void {
    const { name, contact, ease } = REVA.strike;
    const seconds = this.guard.secondsToStrike;
    if (seconds > contact || this.clips.isPlayingOnce) return;
    this.clips.playOnce(name, contact - seconds, ease);
  }

  private chooseClip(): BirdClip {
    const state = this.flight.state;
    if (this.flight.isGliding) return REVA.clips.gliding;
    const isRecovering = state === 'diving' && !this.guard.isStooping;
    return REVA.clips[isRecovering ? 'sprinting' : state];
  }
}
