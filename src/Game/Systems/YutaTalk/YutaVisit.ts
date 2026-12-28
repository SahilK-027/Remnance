import * as THREE from 'three';
import { TORCH } from '../../../Config/torch';
import { YUTA, YUTA_CAMP } from '../../../Config/yuta';
import type { ArrowKind, ArrowPath } from '../../../Types/archery';
import type {
  CampPlace,
  YutaFright,
  YutaVisitEvents,
  YutaVisitSetup,
} from '../../../Types/yuta';
import FireSound from '../../Audio/FireSound';
import EventEmitter from '../../Core/EventEmitter';
import type Input from '../../Core/Input';
import CampKuma from '../../Entities/Yuta/CampKuma';
import Yuta from '../../Entities/Yuta/Yuta';
import YutaTalk from './YutaTalk';
import { yutaStage } from './yutaStage';

export default class YutaVisit {
  private readonly setup: YutaVisitSetup;
  private readonly talk: YutaTalk;
  private readonly fireSound: FireSound;
  private yuta: Yuta | null; // null once he has left the forest
  private kuma: CampKuma | null; // null once he follows Inyo

  public readonly events: EventEmitter<YutaVisitEvents>;

  public constructor(setup: YutaVisitSetup) {
    this.setup = setup;
    this.events = new EventEmitter();
    const yuta = this.createYuta();
    this.yuta = yuta;
    if (setup.save.get('yuta').leaveAt === null) this.kuma = this.createKuma();
    else {
      this.kuma = null;
      setup.camp.releaseKuma();
    }
    this.fireSound = new FireSound(
      setup.sound,
      setup.camp.fireSpot,
      YUTA_CAMP.fire.sound,
    );
    this.talk = new YutaTalk({
      box: setup.box,
      yuta,
      camera: setup.camera,
      heightField: setup.heightField,
      honey: setup.honey,
    });
    this.setTalk();
  }

  public get isTalking(): boolean {
    return this.talk.isActive;
  }

  public get cover(): number {
    return this.talk.cover;
  }

  public get canTalk(): boolean {
    const { yuta } = this;
    const { player } = this.setup;
    return (
      yuta !== null &&
      !player.isControlLocked &&
      !player.isDowned &&
      (player.isRiding || (!player.isCarried && player.isGrounded)) &&
      yuta.canTalk(player.position)
    );
  }

  public get yutaBody(): THREE.Object3D | undefined {
    return this.yuta?.root;
  }

  public get kumaBody(): THREE.Object3D | undefined {
    return this.kuma?.root;
  }

  public canReplay(isGiven: boolean): boolean {
    return this.yuta !== null && (isGiven || this.kuma !== null);
  }

  public startTalk(): void {
    const { sound, player, save } = this.setup;
    sound.preload('yutaTalk', false).catch(console.error);
    player.isControlLocked = true;
    this.talk.start(yutaStage(save.get('yuta')));
  }

  public handleInput(input: Input): void {
    this.talk.handleInput(input);
  }

  public removeKuma(): void {
    this.kuma?.destroy();
    this.kuma = null;
    this.setup.camp.releaseKuma();
  }

  public startle(point: THREE.Vector3, kind: ArrowKind): void {
    this.yuta?.startle(point, kind);
    this.kuma?.startle(point, kind);
  }

  public feel(path: ArrowPath): void {
    this.yuta?.feel(path);
    this.kuma?.feel(path);
  }

  public update(delta: number, fireDamp: number): void {
    const { player, camp } = this.setup;
    this.yuta?.update(delta, player.position);
    this.kuma?.update(delta, player.position);
    this.fireSound.update(
      player.position,
      camp.isBurning,
      THREE.MathUtils.lerp(1, TORCH.rain.sound, fireDamp),
    );
    this.talk.update(delta);
    this.partWithYuta();
  }

  public destroy(): void {
    this.events.destroy();
    this.talk.destroy();
    this.yuta?.destroy();
    this.kuma?.destroy();
    this.fireSound.destroy();
  }

  private createYuta(): Yuta {
    const { camp, assets, fire } = this.setup;
    const yuta = new Yuta({
      camp: camp.group,
      model: assets.get('yutaModel'),
      place: camp.yuta,
      fire,
    });
    yuta.events.on('frightened', (cause) => {
      this.hearYuta(yuta, cause);
    });
    return yuta;
  }

  private createKuma(): CampKuma {
    const { camp, assets, heightField, fire, bearEyes, sound } = this.setup;
    const kuma = new CampKuma({
      camp: camp.group,
      model: assets.get('kumaModel'),
      place: camp.kuma,
      walk: camp.kumaWalk,
      heightField,
      fire,
    });
    bearEyes.attach(kuma.root);
    kuma.events.on('spooked', () => {
      if (this.isTalking) return;
      const { x, y, z } = kuma.root.position;
      sound.play('bear_call', { position: { x, y, z } });
    });
    return kuma;
  }

  private setTalk(): void {
    const { player, save, sound, hud } = this.setup;
    const { events } = this.talk;
    events.on('voiced', (voice) => {
      sound.play(voice);
    });
    events.on('faced', (face) => {
      player.talkFace = face;
    });
    events.on('met', () => {
      save.set('yuta', { hasMet: true });
    });
    events.on('agreed', () => {
      save.set('yuta', { hasAgreed: true });
    });
    events.on('placed', (place) => {
      this.meetYuta(place);
    });
    events.on('kumaCalled', () => {
      this.kuma?.comeToInyo();
    });
    events.on('given', () => {
      this.events.emit('given');
    });
    events.on('ended', () => {
      player.isControlLocked = false;
      player.talkFace = null;
      hud.hidden = false;
    });
  }

  private hearYuta(yuta: Yuta, cause: YutaFright): void {
    const { player, save, sound, notices } = this.setup;
    const { heardWithin, lines, names, voicePitch } = YUTA.fright;
    const { x, y, z } = yuta.place;
    const { position } = player;
    if (Math.hypot(position.x - x, position.z - z) > heardWithin) return;
    sound.play('yuta_hm', { position: { x, y, z }, pitch: voicePitch });
    const name = save.get('yuta').hasMet ? names.met : names.stranger;
    notices.showToast({ text: `${name}: ${lines[cause]}` });
  }

  private meetYuta(place: CampPlace): void {
    const { player, camera, hud, leaveMount } = this.setup;
    const { x, y, z, yaw } = place;
    leaveMount(place);
    player.teleport(new THREE.Vector3(x, y, z), yaw);
    camera.restore({ ...camera.orientation, azimuth: yaw + Math.PI });
    camera.snap();
    hud.hidden = true;
  }

  private partWithYuta(): void {
    const { yuta } = this;
    const { save, dayNight, camp } = this.setup;
    const { leaveAt } = save.get('yuta');
    if (!yuta || leaveAt === null || this.isTalking) return;
    if (dayNight.gameHours < leaveAt) return;
    yuta.vanish();
    if (!yuta.isGone) return;
    yuta.destroy();
    this.yuta = null;
    camp.abandon();
    save.set('yuta', { hasLeft: true });
  }
}
