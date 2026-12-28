import * as THREE from 'three';
import { YUTA_TALK } from '../../../Config/yuta';
import type {
  CampPlace,
  CampPoint,
  HoneyCheck,
  TalkChoice,
  TalkLine,
  TalkScene,
  YutaSceneId,
  YutaShot,
  YutaStage,
  YutaTalkEvents,
  YutaTalkSetup,
} from '../../../Types/yuta';
import type Camera from '../../Core/Camera';
import EventEmitter from '../../Core/EventEmitter';
import type Input from '../../Core/Input';
import type Yuta from '../../Entities/Yuta/Yuta';
import type TalkBox from '../../UI/TalkBox/TalkBox';
import type HeightField from '../../World/Terrain/HeightField';

export default class YutaTalk {
  private static readonly CLEARANCE = 0.5;

  private readonly box: TalkBox;
  private readonly yuta: Yuta;
  private readonly camera: Camera;
  private readonly heightField: HeightField;
  private readonly pose: THREE.Vector3;
  private readonly look: THREE.Vector3;
  private stage: 'idle' | 'arriving' | 'talking' | 'parting';
  private darkness: number;
  private scene: YutaSceneId;
  private lines: readonly TalkLine[];
  private line: number;
  private isAsking: boolean;
  private lineTime: number;
  private hasCut: boolean;
  private readonly honey: () => number;
  private readonly lastGreeting: Map<YutaSceneId, number>;
  private story: YutaStage;
  private choices: readonly TalkChoice[]; // on offer after the scene's last line
  private hasOffered: boolean;
  private hasAgreed: boolean; // told once the talk ends, so a reload midway starts it over

  public readonly events: EventEmitter<YutaTalkEvents>;

  public constructor({ box, yuta, camera, heightField, honey }: YutaTalkSetup) {
    this.box = box;
    this.yuta = yuta;
    this.camera = camera;
    this.heightField = heightField;
    this.pose = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.stage = 'idle';
    this.darkness = 0;
    this.scene = 'first';
    this.lines = [];
    this.line = 0;
    this.isAsking = false;
    this.lineTime = 0;
    this.hasCut = false;
    this.honey = honey;
    this.lastGreeting = new Map();
    this.story = 'new';
    this.choices = [];
    this.hasOffered = false;
    this.hasAgreed = false;
    this.events = new EventEmitter();
    box.events.on('pressed', this.onPressed);
    box.events.on('picked', this.onPicked);
  }

  public get isActive(): boolean {
    return this.stage !== 'idle';
  }

  public get cover(): number {
    return this.darkness;
  }

  public start(story: YutaStage): void {
    if (this.isActive) return;
    this.stage = 'arriving';
    this.story = story;
    this.scene = YUTA_TALK.opens[story];
    this.hasOffered = false;
    this.hasAgreed = false;
    this.yuta.isTalking = true;
  }

  public handleInput(input: Input): void {
    if (this.stage !== 'talking') return;
    if (input.wasPressed('menu')) {
      this.close();
      return;
    }
    if (input.wasPressed('forward')) this.box.movePick(-1);
    if (input.wasPressed('backward')) this.box.movePick(1);
    if (input.wasPressed('interact') || input.wasPressed('jump')) this.press();
  }

  public update(delta: number): void {
    const isDark = this.stage === 'arriving' || this.stage === 'parting';
    const step = delta / YUTA_TALK.fade;
    this.darkness = THREE.MathUtils.clamp(
      this.darkness + (isDark ? step : -step),
      0,
      1,
    );
    if (this.stage === 'arriving' && this.darkness === 1) this.arrive();
    else if (this.stage === 'parting' && this.darkness === 1) this.part();
    this.box.update(delta);
    if (this.stage !== 'talking') return;
    this.cutWhenDue(delta);
    this.askWhenSaid();
  }

  public destroy(): void {
    this.box.events.off('pressed', this.onPressed);
    this.box.events.off('picked', this.onPicked);
    this.events.destroy();
  }

  private arrive(): void {
    const { x, z, yaw } = this.yuta.place;
    const ahead = YUTA_TALK.inyoAhead;
    const inyoX = x + Math.sin(yaw) * ahead;
    const inyoZ = z + Math.cos(yaw) * ahead;
    this.yuta.stand();
    this.events.emit('placed', {
      x: inyoX,
      y: this.heightField.getHeight(inyoX, inyoZ),
      z: inyoZ,
      yaw: yaw + Math.PI,
    });
    this.stage = 'talking';
    this.open(this.scene);
  }

  private part(): void {
    this.stage = 'idle';
    this.camera.releaseShot(true);
    this.events.emit('given');
    this.events.emit('ended');
  }

  private open(id: YutaSceneId): void {
    const scene: TalkScene = YUTA_TALK.scenes[id];
    this.scene = id;
    this.lines =
      id === YUTA_TALK.opens[this.story] && id !== 'first'
        ? [this.pickGreeting(id, scene.lines)]
        : this.fitting(scene.lines);
    this.choices = this.fitting(scene.choices);
    this.line = 0;
    if (id === 'offer') this.hasOffered = true;
    if (id === 'task') this.agree();
    this.speak();
  }

  private fitting<T extends { readonly when?: HoneyCheck }>(
    all: readonly T[],
  ): readonly T[] {
    const hasEnough = this.honey() >= YUTA_TALK.honey.need;
    return all.filter(({ when }) => !when || (when === 'enough') === hasEnough);
  }

  private agree(): void {
    this.story = 'agreed';
    this.hasAgreed = true;
  }

  private speak(): void {
    const line = this.lines[this.line];
    if (!line) return;
    this.isAsking = false;
    const speaker = line.by ?? 'yuta';
    this.box.say(
      YUTA_TALK.names[speaker],
      this.fill(line.text),
      speaker === 'inyo',
    );
    if (line.clip) this.yuta.play(line.clip);
    if (line.voice) this.events.emit('voiced', line.voice);
    this.events.emit('faced', line.face ?? 'calm');
    if (line.callsKuma) this.events.emit('kumaCalled');
    this.lineTime = 0;
    this.hasCut = false;
    this.frame(line.shot);
  }

  private cutWhenDue(delta: number): void {
    const cut = this.lines[this.line]?.cut;
    if (!cut || this.hasCut) return;
    this.lineTime += delta;
    if (this.lineTime < cut.after) return;
    this.hasCut = true;
    this.frame(cut.to);
  }

  private fill(text: string): string {
    return text
      .replace('{need}', String(YUTA_TALK.honey.need))
      .replace('{count}', String(this.honey()));
  }

  private askWhenSaid(): void {
    const { choices } = this;
    const isLast = this.line === this.lines.length - 1;
    if (!isLast || this.isAsking || this.box.isTyping || choices.length === 0)
      return;
    this.isAsking = true;
    this.box.ask(choices.map(({ label }) => this.fill(label)));
  }

  private press(): void {
    if (this.box.isTyping) this.box.finishLine();
    else if (this.isAsking) this.onPicked(this.box.choice);
    else if (this.line < this.lines.length - 1) {
      this.line++;
      this.speak();
    } else if (this.choices.length === 0) this.moveOn();
  }

  private moveOn(): void {
    const { then }: TalkScene = YUTA_TALK.scenes[this.scene];
    if (then) this.open(then);
    else this.close();
  }

  private close(): void {
    const { isGift }: TalkScene = YUTA_TALK.scenes[this.scene];
    this.box.hide();
    this.yuta.isTalking = false;
    if (this.hasOffered) this.events.emit('met');
    if (this.hasAgreed) this.events.emit('agreed');
    if (isGift) {
      this.stage = 'parting';
      return;
    }
    this.stage = 'idle';
    this.camera.releaseShot(false);
    this.events.emit('ended');
  }

  private pickGreeting(id: YutaSceneId, lines: readonly TalkLine[]): TalkLine {
    const next = ((this.lastGreeting.get(id) ?? -1) + 1) % lines.length;
    this.lastGreeting.set(id, next);
    const line = lines[next];
    if (!line) throw new Error(`Yuta has nothing to say in ${id}`);
    return line;
  }

  private frame(shot: YutaShot): void {
    const { at, look } = YUTA_TALK.shots[shot];
    this.toWorld(at, this.pose);
    this.toWorld(look, this.look);
    const floor = this.heightField.getHeight(this.pose.x, this.pose.z);
    this.pose.y = Math.max(this.pose.y, floor + YutaTalk.CLEARANCE);
    this.camera.holdShot(this.pose, this.look);
  }

  private toWorld([left, up, ahead]: CampPoint, out: THREE.Vector3): void {
    const { x, y, z, yaw }: CampPlace = this.yuta.place;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    out.set(x + left * cos + ahead * sin, y + up, z - left * sin + ahead * cos);
  }

  private readonly onPressed = (): void => {
    if (this.stage === 'talking') this.press();
  };

  private readonly onPicked = (index: number): void => {
    const choice = this.choices[index];
    if (this.stage !== 'talking' || !this.isAsking || !choice) return;
    if (choice.to) this.open(choice.to);
    else this.close();
  };
}
