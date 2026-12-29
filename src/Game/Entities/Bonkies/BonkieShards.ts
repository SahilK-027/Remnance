import * as THREE from 'three';
import { BONKIES } from '../../../Config/bonkies';
import type { BonkiePart } from '../../../Types/bonkies';
import { randomBetween } from '../../Utils/random';
import type BonkieDust from './BonkieDust';
import type BonkieTemplate from './BonkieTemplate';
import LoosePiece from './LoosePiece';

interface Shard {
  readonly part: BonkiePart;
  readonly corners: readonly number[];
  readonly piece: LoosePiece;
  readonly middle: THREE.Vector3; // where its centre was when he broke
  wait: number;
  isGone: boolean;
}

export default class BonkieShards {
  private static readonly HEAVY: Partial<Record<BonkiePart, number>> = {
    skull: 1.7,
    ribs: 1.35,
    hips: 1.35,
  };
  private static readonly LIGHT = 0.7;
  private static readonly DUSTY: readonly BonkiePart[] = [
    'upperArmL',
    'upperArmR',
    'thighL',
    'thighR',
    'hips',
  ];
  private static readonly SCALE = new THREE.Vector3(1, 1, 1);

  private readonly body: THREE.SkinnedMesh;
  private readonly bonePart: readonly number[];
  private readonly shards: readonly Shard[];
  private readonly frozen: readonly THREE.Matrix4[]; // each bone's pose when he broke, from its shard's centre
  private readonly skeleton: THREE.Skeleton; // set from the pieces, never by its bones
  private readonly box: THREE.Box3;
  private readonly matrix: THREE.Matrix4;
  private readonly push: THREE.Vector3;
  private readonly turn: THREE.Quaternion;
  private time: number;

  public readonly mesh: THREE.SkinnedMesh;

  public constructor(template: BonkieTemplate, body: THREE.SkinnedMesh) {
    this.body = body;
    this.bonePart = template.bonePart;
    this.shards = template.spans.map(({ part, corners }) => ({
      part,
      corners,
      piece: new LoosePiece(corners.length),
      middle: new THREE.Vector3(),
      wait: 0,
      isGone: true,
    }));
    this.frozen = template.bonePart.map(() => new THREE.Matrix4());
    this.box = new THREE.Box3();
    this.matrix = new THREE.Matrix4();
    this.push = new THREE.Vector3();
    this.turn = new THREE.Quaternion();
    this.time = 0;
    const { bones, boneInverses } = body.skeleton;
    this.skeleton = new THREE.Skeleton(bones, boneInverses);
    this.skeleton.computeBoneTexture();
    this.skeleton.update = (): void => undefined;
    this.mesh = new THREE.SkinnedMesh(template.shards, body.material);
    this.mesh.bind(this.skeleton, body.bindMatrix);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  public get isDone(): boolean {
    return this.shards.every(({ isGone }) => isGone);
  }

  public headMatrix(head: number, out: THREE.Matrix4): THREE.Matrix4 | null {
    const shard = this.shards[this.bonePart[head] ?? -1];
    if (!shard || shard.isGone) return null;
    return out.fromArray(this.skeleton.boneMatrices ?? [], head * 16);
  }

  public shatter(yaw: number, ground: number, dust: BonkieDust): void {
    const { body, box, matrix, push } = this;
    this.time = 0;
    this.turn.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
    const chest = this.placePieces();
    for (const shard of this.shards) {
      const { piece, part, middle } = shard;
      push.copy(middle).sub(chest).setY(0).normalize();
      piece.velocity
        .copy(push)
        .multiplyScalar(randomBetween(0.6, 1.45))
        .add(push.set(0, 0, -0.55).applyQuaternion(this.turn))
        .setY(randomBetween(0.8, 2));
      piece.spin.set(
        randomBetween(-7, 7),
        randomBetween(-5, 5),
        randomBetween(-7, 7),
      );
      if (part === 'skull') {
        const { skullPush, skullSpin } = BONKIES.shatter;
        piece.velocity.set(...skullPush).applyQuaternion(this.turn);
        piece.spin.set(...skullSpin).applyQuaternion(this.turn);
        dust.chip(piece.position, ground, 0.7);
      } else if (part === 'ribs' || part === 'hips') {
        piece.velocity.multiplyScalar(0.6);
        piece.spin.multiplyScalar(0.45);
      }
      if (BonkieShards.DUSTY.includes(part))
        dust.chip(piece.position, ground, 0.45);
    }
    dust.chip(chest, ground, 1.5);
    const poses = body.skeleton.boneMatrices ?? [];
    this.frozen.forEach((pose, bone) => {
      const shard = this.shards[this.bonePart[bone] ?? -1];
      if (!shard) return;
      const { x, y, z } = shard.middle;
      pose
        .fromArray(poses, bone * 16)
        .premultiply(matrix.makeTranslation(-x, -y, -z));
    });
    box.makeEmpty();
    this.place();
  }

  public update(
    delta: number,
    groundAt: (x: number, z: number) => number,
    dust: BonkieDust,
  ): void {
    if (!this.mesh.visible) return;
    this.time += delta;
    const { breakAfter, longest } = BONKIES.shatter;
    for (const shard of this.shards) {
      if (shard.isGone) continue;
      const { piece, part } = shard;
      const ground = groundAt(piece.position.x, piece.position.z);
      piece.update(delta, ground);
      const isDue =
        piece.hasLanded && this.time > breakAfter + shard.wait * 0.3;
      if (!isDue && this.time <= longest) continue;
      shard.isGone = true;
      dust.burstBone(
        piece.position,
        piece.quaternion,
        piece.points,
        ground,
        BonkieShards.HEAVY[part] ?? BonkieShards.LIGHT,
      );
    }
    this.place();
  }

  public hide(): void {
    this.mesh.visible = false;
    for (const shard of this.shards) shard.isGone = true;
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.skeleton.dispose();
  }

  private placePieces(): THREE.Vector3 {
    const { body, box } = this;
    const chest = new THREE.Vector3();
    for (const shard of this.shards) {
      const { piece, corners, middle, part } = shard;
      box.makeEmpty();
      corners.forEach((vertex, i) => {
        const point = piece.points[i];
        if (!point) return;
        body.getVertexPosition(vertex, point).applyMatrix4(body.matrixWorld);
        box.expandByPoint(point);
      });
      box.getCenter(middle);
      for (const point of piece.points) point.sub(middle);
      piece.position.copy(middle);
      piece.quaternion.identity();
      piece.wake();
      shard.isGone = false;
      shard.wait = Math.random() * 0.5;
      if (part === 'ribs') chest.copy(middle);
    }
    return chest;
  }

  private place(): void {
    const { matrix, skeleton, bonePart } = this;
    const out = skeleton.boneMatrices;
    if (!out) return;
    this.frozen.forEach((pose, bone) => {
      const shard = this.shards[bonePart[bone] ?? -1];
      if (!shard || shard.isGone) {
        out.fill(0, bone * 16, bone * 16 + 16);
        return;
      }
      const { position, quaternion } = shard.piece;
      matrix
        .compose(position, quaternion, BonkieShards.SCALE)
        .multiply(pose)
        .toArray(out, bone * 16);
    });
    if (skeleton.boneTexture) skeleton.boneTexture.needsUpdate = true;
    this.mesh.visible = !this.isDone;
  }
}
