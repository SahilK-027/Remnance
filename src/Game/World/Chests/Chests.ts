import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { CHESTS } from '../../../Config/chests';
import type {
  ChestSpot,
  ChestsEvents,
  ChestsSave,
  ChestsSetup,
} from '../../../Types/chests';
import EventEmitter from '../../Core/EventEmitter';
import type Physics from '../../Core/Physics/Physics';
import ChestGlow from './ChestGlow';

interface Chest {
  readonly spot: ChestSpot;
  readonly root: THREE.Object3D;
  readonly mixer: THREE.AnimationMixer;
  readonly open: THREE.AnimationAction;
  body: RAPIER.RigidBody | null;
  isOpen: boolean;
}

interface Opening {
  readonly chest: Chest;
  time: number;
  isCardDue: boolean;
  fadeTime: number;
}

export default class Chests {
  private readonly physics: Physics;
  private readonly chests: Chest[];
  private readonly glow: ChestGlow;
  private opening: Opening | null;
  private readonly unsealed: Set<string>; // sealed spots whose trial is won

  public readonly group: THREE.Group;
  public readonly events: EventEmitter<ChestsEvents>;

  public constructor({
    scene,
    physics,
    heightField,
    surfaceTop,
    model,
    save,
  }: ChestsSetup) {
    this.physics = physics;
    this.group = new THREE.Group();
    this.events = new EventEmitter();
    this.opening = null;
    const clip = Chests.findClip(model);
    const opened = new Set(save?.opened ?? []);
    this.unsealed = new Set(save?.unsealed ?? []);
    this.chests = CHESTS.spots.map((spot) =>
      this.createChest(
        model.scene,
        clip,
        spot,
        (spot.perched ? surfaceTop(spot.x, spot.z) : null) ??
          heightField.getHeight(spot.x, spot.z),
        opened.has(spot.id),
      ),
    );
    this.glow = new ChestGlow(scene, CHESTS.glow);
    this.setGroup(scene);
  }

  public get saveState(): ChestsSave {
    return {
      opened: this.chests
        .filter((chest) => chest.isOpen && !this.isRewardDue(chest))
        .map((chest) => chest.spot.id),
      unsealed: [...this.unsealed],
      layout: CHESTS.layout,
    };
  }

  public get isOpening(): boolean {
    return this.opening !== null && this.opening.time < CHESTS.lockTime;
  }

  public get isRewardComing(): boolean {
    return this.opening?.isCardDue ?? false;
  }

  public get spots(): readonly ChestSpot[] {
    return CHESTS.spots;
  }

  public isUnsealed(id: string): boolean {
    return this.unsealed.has(id);
  }

  public unseal(id: string): void {
    this.unsealed.add(id);
  }

  public isOpened(id: string): boolean {
    return this.chests.some((chest) => chest.spot.id === id && chest.isOpen);
  }

  public spotPosition(id: string, out: THREE.Vector3): THREE.Vector3 | null {
    const chest = this.chests.find((one) => one.spot.id === id);
    return chest ? out.copy(chest.root.position) : null;
  }

  public canOpen(feet: THREE.Vector3): boolean {
    return this.opening === null && this.nearest(feet) !== null;
  }

  public tryOpen(feet: THREE.Vector3): boolean {
    if (this.opening) return false;
    const chest = this.nearest(feet);
    if (!chest) return false;
    this.start(chest);
    return true;
  }

  public sealedNear(feet: THREE.Vector3): ChestSpot | null {
    const chest = this.chests.find(
      ({ spot, root, isOpen }) =>
        !isOpen &&
        this.isSealed(spot) &&
        root.position.distanceTo(feet) < CHESTS.sealedReach,
    );
    return chest?.spot ?? null;
  }

  public openById(id: string): void {
    const chest = this.chests.find((one) => one.spot.id === id);
    if (chest && !chest.isOpen && !this.opening) this.start(chest);
  }

  public releaseGlow(): void {
    if (this.opening && this.opening.fadeTime < 0) this.opening.fadeTime = 0;
  }

  public reset(): void {
    this.opening = null;
    this.glow.intensity = 0;
    for (const chest of this.chests) {
      chest.isOpen = false;
      chest.open.stop();
      chest.mixer.update(0);
    }
  }

  public update(delta: number): void {
    const opening = this.opening;
    if (!opening) return;
    opening.time += delta;
    opening.chest.mixer.update(delta);
    if (opening.isCardDue && opening.time >= CHESTS.cardDelay) {
      opening.isCardDue = false;
      this.events.emit('opened', opening.chest.spot);
    }
    this.glow.intensity = this.glowAt(opening);
    this.glow.update(delta);
    if (opening.fadeTime >= 0) opening.fadeTime += delta;
    if (opening.fadeTime >= CHESTS.glow.fade) {
      this.glow.intensity = 0;
      this.opening = null;
    }
  }

  public destroy(): void {
    for (const chest of this.chests) {
      chest.mixer.stopAllAction();
      if (chest.body) this.physics.world?.removeRigidBody(chest.body);
    }
    this.glow.destroy();
    this.group.removeFromParent();
    this.events.destroy();
  }

  private setGroup(scene: THREE.Scene): void {
    scene.add(this.group);
  }

  private createChest(
    source: THREE.Object3D,
    clip: THREE.AnimationClip,
    spot: ChestSpot,
    ground: number,
    isOpen: boolean,
  ): Chest {
    const root = source.clone(true);
    root.position.set(spot.x, ground, spot.z);
    root.rotation.y = spot.yaw;
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = true;
      child.receiveShadow = true;
    });
    this.group.add(root);
    const mixer = new THREE.AnimationMixer(root);
    const open = mixer.clipAction(clip);
    open.setLoop(THREE.LoopOnce, 1);
    open.clampWhenFinished = true;
    const chest: Chest = {
      spot,
      root,
      mixer,
      open,
      body: this.createBody(root),
      isOpen,
    };
    if (isOpen) Chests.showOpen(chest);
    return chest;
  }

  private createBody(root: THREE.Object3D): RAPIER.RigidBody | null {
    const world = this.physics.world;
    if (!world) return null;
    const { halfWidth, halfHeight, halfDepth } = CHESTS.collider;
    const rotation = new THREE.Quaternion().setFromEuler(root.rotation);
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed()
        .setTranslation(
          root.position.x,
          root.position.y + halfHeight,
          root.position.z,
        )
        .setRotation(rotation),
    );
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(halfWidth, halfHeight, halfDepth),
      body,
    );
    return body;
  }

  private nearest(feet: THREE.Vector3): Chest | null {
    let best: Chest | null = null;
    let bestDistance = CHESTS.reach;
    for (const chest of this.chests) {
      if (chest.isOpen || this.isSealed(chest.spot)) continue;
      const distance = Math.hypot(
        chest.root.position.x - feet.x,
        chest.root.position.z - feet.z,
      );
      if (distance < bestDistance) {
        best = chest;
        bestDistance = distance;
      }
    }
    return best;
  }

  private isRewardDue(chest: Chest): boolean {
    return this.opening?.chest === chest && this.opening.isCardDue;
  }

  private isSealed(spot: ChestSpot): boolean {
    return spot.sealed === true && !this.unsealed.has(spot.id);
  }

  private start(chest: Chest): void {
    chest.isOpen = true;
    chest.open.reset().play();
    this.glow.placeOn(chest.root);
    this.opening = { chest, time: 0, isCardDue: true, fadeTime: -1 };
    this.events.emit('opening', chest.spot);
  }

  private glowAt(opening: Opening): number {
    const { rise, fade } = CHESTS.glow;
    const risen = THREE.MathUtils.smoothstep(
      opening.time,
      rise.start,
      rise.end,
    );
    if (opening.fadeTime < 0) return risen;
    return risen * (1 - THREE.MathUtils.clamp(opening.fadeTime / fade, 0, 1));
  }

  private static showOpen(chest: Chest): void {
    chest.open.play();
    chest.open.time = chest.open.getClip().duration;
    chest.mixer.update(0);
  }

  private static findClip(model: ChestsSetup['model']): THREE.AnimationClip {
    const clip = THREE.AnimationClip.findByName(model.animations, CHESTS.clip);
    if (!clip) throw new Error(`Chest model has no ${CHESTS.clip} clip`);
    return clip;
  }
}
