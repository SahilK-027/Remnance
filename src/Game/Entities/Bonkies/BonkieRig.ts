import * as THREE from 'three';
import { BONKIES } from '../../../Config/bonkies';
import type {
  BonkieBurst,
  BonkieClip,
  BonkieHitShape,
} from '../../../Types/bonkies';
import type { SnowLift } from '../../../Types/trails';
import type BonkieDust from './BonkieDust';
import BonkieEyes from './BonkieEyes';
import BonkieShards from './BonkieShards';
import BonkieTemplate from './BonkieTemplate';

interface PlayOptions {
  readonly fade?: number;
  readonly speed?: number;
  readonly isLoop?: boolean;
}

interface Burst extends BonkieBurst {
  readonly node: THREE.Object3D;
  isUp: boolean;
}

interface HitShape extends BonkieHitShape {
  readonly start: THREE.Object3D;
  readonly end: THREE.Object3D;
}

export default class BonkieRig {
  private static readonly ROUGHNESS = 0.75;
  private static readonly CLIPS: readonly BonkieClip[] = [
    'Rise',
    'Idle',
    'Alert',
    'Walk',
    'Run',
    'Attack',
    'Swipe',
    'Hit',
    'Death',
  ];
  private static readonly CRUMB_RATE = 9.6; // per bone while he climbs out
  private static readonly SCRAPE_RATE = 18; // per hand while he digs
  private static readonly CRUMBS_UNTIL = 3.7; // of the rise clip
  private static readonly SCRAPE_BELOW = 0.22;
  private static readonly SKULL_REACH = 1.75; // neck lengths from the neck to the middle of the skull

  private readonly dust: BonkieDust;
  private readonly groundAt: (x: number, z: number) => number;
  private readonly snowLift: SnowLift;
  private readonly body: THREE.SkinnedMesh;
  private readonly material: THREE.MeshStandardMaterial;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions: ReadonlyMap<BonkieClip, THREE.AnimationAction>;
  private readonly eyes: BonkieEyes;
  private readonly shards: BonkieShards;
  private readonly headBone: number;
  private readonly bursts: readonly Burst[];
  private readonly crumbs: readonly THREE.Object3D[];
  private readonly hands: readonly THREE.Object3D[];
  private readonly shapes: readonly HitShape[];
  private readonly headMatrix: THREE.Matrix4;
  private readonly spot: THREE.Vector3;
  private readonly start: THREE.Vector3;
  private readonly end: THREE.Vector3;
  private readonly onRay: THREE.Vector3;
  private readonly onShape: THREE.Vector3;
  private readonly ray: THREE.Ray;
  private action: THREE.AnimationAction | null;
  private clip: BonkieClip | null;
  private breakTime: number | null; // since he broke

  public readonly holder: THREE.Group;
  public readonly head: THREE.Object3D;
  public readonly club: THREE.Object3D;

  public constructor(
    scene: THREE.Scene,
    template: BonkieTemplate,
    dust: BonkieDust,
    groundAt: (x: number, z: number) => number,
    snowLift: SnowLift,
  ) {
    this.dust = dust;
    this.groundAt = groundAt;
    this.snowLift = snowLift;
    const model = template.createModel();
    this.holder = new THREE.Group();
    this.holder.add(model);
    this.holder.visible = false;
    this.body = BonkieTemplate.findBody(model);
    this.eyes = new BonkieEyes(template.eyes);
    this.material = this.createMaterial(template.map);
    this.body.material = this.material;
    this.body.castShadow = true;
    this.body.receiveShadow = true;
    this.body.frustumCulled = false;
    this.mixer = new THREE.AnimationMixer(model);
    this.actions = new Map(
      BonkieRig.CLIPS.map((name) => {
        const clip = template.animations.find((one) => one.name === name);
        if (!clip) throw new Error(`The Bonkie model has no clip "${name}"`);
        return [name, this.mixer.clipAction(clip)];
      }),
    );
    this.shards = new BonkieShards(template, this.body);
    this.head = this.node('Head');
    this.club = this.node('ClubR');
    this.headBone = this.body.skeleton.bones.findIndex(
      (bone) => bone === this.head,
    );
    this.bursts = BONKIES.bursts.map((burst) => ({
      ...burst,
      node: this.node(burst.bone),
      isUp: false,
    }));
    this.crumbs = BONKIES.crumbs.map((name) => this.node(name));
    this.hands = [this.node('HandL'), this.node('HandR')];
    this.shapes = BONKIES.shapes.map((shape) => ({
      ...shape,
      start: this.node(shape.from),
      end: this.node(shape.to),
    }));
    this.headMatrix = new THREE.Matrix4();
    this.spot = new THREE.Vector3();
    this.start = new THREE.Vector3();
    this.end = new THREE.Vector3();
    this.onRay = new THREE.Vector3();
    this.onShape = new THREE.Vector3();
    this.ray = new THREE.Ray();
    this.action = null;
    this.clip = null;
    this.breakTime = null;
    scene.add(...this.roots);
  }

  public get roots(): readonly THREE.Object3D[] {
    return [this.holder, this.shards.mesh, this.eyes.mesh];
  }

  public get isBroken(): boolean {
    return this.breakTime !== null;
  }

  public get isGone(): boolean {
    return (
      this.breakTime !== null &&
      this.shards.isDone &&
      this.breakTime > BONKIES.shatter.longest
    );
  }

  public play(
    name: BonkieClip,
    { fade = 0.15, speed = 1, isLoop = false }: PlayOptions = {},
  ): void {
    const action = this.actions.get(name);
    if (!action) return;
    if (isLoop && this.clip === name) {
      action.timeScale = speed;
      return;
    }
    const previous = this.action;
    action.reset();
    action.setLoop(
      isLoop ? THREE.LoopRepeat : THREE.LoopOnce,
      isLoop ? Infinity : 1,
    );
    action.clampWhenFinished = true;
    action.timeScale = speed;
    if (speed < 0) action.time = action.getClip().duration;
    action.play();
    if (previous && previous !== action && fade > 0)
      action.crossFadeFrom(previous, fade, false);
    else if (previous && previous !== action) previous.stop();
    this.action = action;
    this.clip = name;
  }

  public pose(): void {
    this.mixer.update(0);
    this.holder.updateMatrixWorld(true);
  }

  public lengthOf(name: BonkieClip): number {
    return this.actions.get(name)?.getClip().duration ?? 0;
  }

  public show(x: number, z: number, yaw: number): void {
    this.mixer.stopAllAction();
    this.action = null;
    this.clip = null;
    this.breakTime = null;
    this.shards.hide();
    this.eyes.level = 1;
    for (const burst of this.bursts) burst.isUp = false;
    this.holder.visible = true;
    this.place(x, z, yaw);
  }

  public hide(): void {
    this.mixer.stopAllAction();
    this.action = null;
    this.clip = null;
    this.breakTime = null;
    this.holder.visible = false;
    this.shards.hide();
    this.eyes.update(null, 0);
  }

  public place(x: number, z: number, yaw: number): void {
    this.holder.position.set(x, this.groundAt(x, z), z);
    this.holder.rotation.y = yaw;
  }

  public rise(delta: number, time: number): void {
    const { spot, dust } = this;
    for (const burst of this.bursts) {
      if (burst.isUp) continue;
      const ground = this.groundUnder(burst.node, burst.along);
      if (spot.y <= ground + burst.above) continue;
      burst.isUp = true;
      dust.breakGround(spot.x, ground, spot.z, burst.power, burst.width);
    }
    if (time > BonkieRig.CRUMBS_UNTIL) return;
    for (const node of this.crumbs) {
      if (Math.random() > BonkieRig.CRUMB_RATE * delta) continue;
      const ground = this.groundUnder(node);
      if (spot.y > ground + 0.08) dust.crumble(spot, ground);
    }
  }

  public dig(delta: number): void {
    const { spot, dust } = this;
    for (const burst of this.bursts) {
      const ground = this.groundUnder(burst.node, burst.along);
      const isUp = spot.y > ground + burst.above;
      if (burst.isUp && !isUp)
        dust.closeGround(spot.x, ground, spot.z, burst.power, burst.width);
      burst.isUp = isUp;
    }
    const headGround = this.groundUnder(this.head);
    const height = spot.y - headGround;
    this.eyes.level = THREE.MathUtils.smoothstep(height, 0.02, 0.3);
    if (height <= 0) return;
    for (const node of this.hands) {
      if (Math.random() > BonkieRig.SCRAPE_RATE * delta) continue;
      const ground = this.groundUnder(node);
      const over = spot.y - ground;
      if (over > -0.1 && over < BonkieRig.SCRAPE_BELOW)
        dust.scrape(spot, ground);
    }
  }

  public shatter(yaw: number): void {
    this.holder.updateMatrixWorld(true);
    this.body.skeleton.update();
    this.breakTime = 0;
    this.shards.shatter(yaw, this.holder.position.y, this.dust);
    this.holder.visible = false;
  }

  public hitBy(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    point: THREE.Vector3,
  ): { readonly shape: number; readonly distance: number } | null {
    const { ray, start, end, onRay, onShape } = this;
    ray.set(origin, direction);
    let nearest = Infinity;
    let found = -1;
    this.shapes.forEach((shape, i) => {
      start.setFromMatrixPosition(shape.start.matrixWorld);
      end.setFromMatrixPosition(shape.end.matrixWorld);
      if (shape.isHead) end.lerpVectors(end, start, BonkieRig.SKULL_REACH);
      const gap = ray.distanceSqToSegment(start, end, onRay, onShape);
      const inside = shape.radius * shape.radius - gap;
      if (inside < 0) return;
      const distance = Math.max(
        0,
        onRay.distanceTo(origin) - Math.sqrt(inside),
      );
      if (distance > length || distance >= nearest) return;
      nearest = distance;
      found = i;
    });
    if (found < 0) return null;
    point.copy(origin).addScaledVector(direction, nearest);
    return { shape: found, distance: nearest };
  }

  public isHeadShape(shape: number): boolean {
    return this.shapes[shape]?.isHead ?? false;
  }

  public shapeBone(shape: number): THREE.Object3D | null {
    return this.shapes[shape]?.start ?? null;
  }

  public update(delta: number, night: number): void {
    const { eyes, headMatrix, body } = this;
    eyes.night = night;
    if (this.breakTime !== null) {
      this.breakTime += delta;
      this.flicker(this.breakTime);
      this.shards.update(
        delta,
        (x, z) => this.groundAt(x, z) + this.snowLift(x, z),
        this.dust,
      );
      const head = this.shards.headMatrix(this.headBone, headMatrix);
      eyes.update(
        head?.multiply(body.bindMatrix) ?? null,
        this.holder.position.y,
      );
      return;
    }
    if (!this.holder.visible) return;
    this.mixer.update(delta);
    this.holder.updateMatrixWorld(true);
    const inverse = body.skeleton.boneInverses[this.headBone];
    if (inverse)
      headMatrix
        .multiplyMatrices(this.head.matrixWorld, inverse)
        .multiply(body.bindMatrix);
    eyes.update(headMatrix, this.holder.position.y);
  }

  public destroy(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
    this.shards.destroy();
    this.eyes.destroy();
    this.material.dispose();
    this.body.skeleton.dispose();
    this.holder.removeFromParent();
  }

  private node(name: string): THREE.Object3D {
    const node = this.body.skeleton.bones.find((bone) => bone.name === name);
    if (!node) throw new Error(`The Bonkie model has no bone "${name}"`);
    return node;
  }

  private createMaterial(
    map: THREE.Texture | null,
  ): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({
      map,
      roughness: BonkieRig.ROUGHNESS,
      side: THREE.DoubleSide,
      shadowSide: THREE.BackSide,
    });
    this.eyes.attach(material);
    return material;
  }

  private groundUnder(node: THREE.Object3D, along = 0): number {
    this.spot.set(0, along, 0).applyMatrix4(node.matrixWorld);
    return this.groundAt(this.spot.x, this.spot.z);
  }

  private flicker(time: number): void {
    const [from, to] = BONKIES.shatter.eyesOut;
    const isDark = Math.sin(time * 70) < -0.2;
    this.eyes.level =
      (1 - THREE.MathUtils.smoothstep(time, from, to)) * (isDark ? 0.25 : 1);
  }
}
