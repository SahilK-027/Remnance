import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { BEAR } from '../../../Config/bear';
import { YUTA, YUTA_CAMP } from '../../../Config/yuta';
import type { ArrowKind, ArrowPath } from '../../../Types/archery';
import type {
  CampKumaEvents,
  CampKumaSetup,
  CampWalk,
} from '../../../Types/yuta';
import EventEmitter from '../../Core/EventEmitter';
import type HeightField from '../../World/Terrain/HeightField';
import DangerSense from '../Animals/DangerSense';

export default class CampKuma {
  private static readonly HALF_LENGTH = BEAR.body.length / 2;

  private readonly mixer: THREE.AnimationMixer;
  private readonly materials: THREE.Material[];
  private readonly heightField: HeightField;
  private readonly walk: CampWalk;
  private readonly fear: DangerSense;
  private readonly sit: THREE.AnimationAction;
  private readonly idle: THREE.AnimationAction;
  private readonly step: THREE.AnimationAction;
  private current: THREE.AnimationAction;
  private state: 'sitting' | 'startled' | 'rising' | 'walking' | 'there';
  private sinceRise: number;
  private calmFor: number; // time since the last danger
  private next: number; // the point of the path he is heading for

  public readonly root: THREE.Group;
  public readonly events: EventEmitter<CampKumaEvents>;

  public constructor(setup: CampKumaSetup) {
    const { camp, model, place, walk, heightField, fire } = setup;
    const body = cloneSkinned(model.scene);
    this.root = new THREE.Group();
    this.root.name = 'CampKuma';
    this.root.rotation.order = 'YXZ';
    this.mixer = new THREE.AnimationMixer(body);
    this.materials = [];
    this.heightField = heightField;
    this.walk = walk;
    this.events = new EventEmitter();
    this.fear = new DangerSense(fire, () => {
      this.jumpUp();
    });
    this.sit = this.action(model, BEAR.clips.sit);
    this.idle = this.action(model, BEAR.clips.idle);
    this.step = this.action(model, BEAR.clips.walk);
    this.step.timeScale = YUTA_CAMP.kumaWalk.speed / BEAR.gaits.walk.stride;
    this.current = this.sit;
    this.state = 'sitting';
    this.sinceRise = 0;
    this.calmFor = 0;
    this.next = 0;

    this.setBody(body);
    this.root.position.set(place.x, place.y, place.z);
    this.root.rotation.y = place.yaw;
    this.sit.play();
    camp.add(this.root);
  }

  public comeToInyo(): void {
    if (this.state === 'sitting') this.fadeTo(this.idle);
    else if (this.state !== 'startled') return;
    this.state = 'rising';
  }

  public startle(point: THREE.Vector3, kind: ArrowKind): void {
    this.fear.startle(point, this.root.position, kind);
  }

  public feel(path: ArrowPath): void {
    this.fear.feel(path, this.root.position, YUTA_CAMP.bodies.kuma);
  }

  public update(delta: number, inyo: THREE.Vector3): void {
    this.root.visible = this.root.position.distanceTo(inyo) < YUTA.shownWithin;
    if (!this.root.visible) return;
    this.fear.update(delta);
    this.fear.sense(this.root.position);
    if (this.state === 'startled') this.calmDown(delta);
    else if (this.state === 'rising') this.rise(delta);
    else if (this.state === 'walking') this.walkOn(delta);
    this.mixer.update(delta);
  }

  public destroy(): void {
    this.mixer.stopAllAction();
    for (const material of this.materials) material.dispose();
    this.root.removeFromParent();
    this.events.destroy();
  }

  private action(model: GLTF, name: string): THREE.AnimationAction {
    const clip = model.animations.find((one) => one.name === name);
    if (!clip) throw new Error(`Kuma has no ${name} clip`);
    return this.mixer.clipAction(clip);
  }

  private fadeTo(next: THREE.AnimationAction): void {
    this.current.fadeOut(BEAR.breakFade);
    next.reset().fadeIn(BEAR.breakFade).play();
    this.current = next;
  }

  private jumpUp(): void {
    this.calmFor = 0;
    if (this.state === 'sitting') {
      this.state = 'startled';
      this.fadeTo(this.idle);
    }
    this.events.emit('spooked');
  }

  private calmDown(delta: number): void {
    this.calmFor = this.fear.isFleeing ? 0 : this.calmFor + delta;
    if (this.calmFor < YUTA_CAMP.kumaCalm) return;
    this.state = 'sitting';
    this.fadeTo(this.sit);
  }

  private rise(delta: number): void {
    this.sinceRise += delta;
    if (this.sinceRise < YUTA_CAMP.kumaWalk.rise) return;
    this.state = 'walking';
    this.fadeTo(this.step);
  }

  private walkOn(delta: number): void {
    const { path, end } = this.walk;
    const { speed, reach } = YUTA_CAMP.kumaWalk;
    const { position } = this.root;
    const target = path[this.next];
    if (!target) {
      if (this.turnToward(end.yaw, delta) > 0) return;
      this.state = 'there';
      this.fadeTo(this.idle);
      return;
    }
    const x = target.x - position.x;
    const z = target.z - position.z;
    if (Math.hypot(x, z) < reach) {
      this.next++;
      return;
    }
    const off = this.turnToward(Math.atan2(x, z), delta);
    const step = speed * delta * Math.max(0, Math.cos(off));
    const { y: yaw } = this.root.rotation;
    position.x += Math.sin(yaw) * step;
    position.z += Math.cos(yaw) * step;
    this.settle();
  }

  private turnToward(yaw: number, delta: number): number {
    const { rotation } = this.root;
    const off = Math.atan2(
      Math.sin(yaw - rotation.y),
      Math.cos(yaw - rotation.y),
    );
    const most = YUTA_CAMP.kumaWalk.turnRate * delta;
    rotation.y += THREE.MathUtils.clamp(off, -most, most);
    return Math.max(0, Math.abs(off) - most);
  }

  private settle(): void {
    const { position, rotation } = this.root;
    const { x, z } = position;
    const ahead = CampKuma.HALF_LENGTH;
    const sin = Math.sin(rotation.y) * ahead;
    const cos = Math.cos(rotation.y) * ahead;
    const front = this.heightField.getHeight(x + sin, z + cos);
    const back = this.heightField.getHeight(x - sin, z - cos);
    position.y = this.heightField.getHeight(x, z);
    rotation.x = Math.atan2(back - front, ahead * 2);
  }

  private setBody(body: THREE.Object3D): void {
    body.scale.setScalar(BEAR.scale);
    body.position.set(0, 0, BEAR.ahead);
    this.root.add(body);
    body.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child as THREE.Mesh;
      const { map, roughness, metalness } =
        mesh.material as THREE.MeshStandardMaterial;
      const material = new THREE.MeshStandardMaterial({
        map,
        roughness,
        metalness,
      });
      this.materials.push(material);
      mesh.material = material;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
    });
  }
}
