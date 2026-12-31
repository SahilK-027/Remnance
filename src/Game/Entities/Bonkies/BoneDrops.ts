import * as THREE from 'three';
import { BONE } from '../../../Config/bone';
import { BONKIES } from '../../../Config/bonkies';
import type { BoneDropsSetup } from '../../../Types/bonkies';
import type { GlintSource, ItemSpot } from '../../../Types/pickups';
import type { SnowLift } from '../../../Types/trails';
import type HeightField from '../../World/Terrain/HeightField';
import type BonkieDust from './BonkieDust';
import LoosePiece from './LoosePiece';
import { spreadCorners } from './spreadCorners';

interface Drop {
  readonly mesh: THREE.Mesh;
  readonly piece: LoosePiece;
  isLying: boolean;
  snow: number; // under it when it came to rest
}

export default class BoneDrops implements GlintSource {
  private static readonly MOST = 6; // as many as there are Bonkies
  private static readonly PREFIX = 'bone:';
  private static readonly BREAK_SIZE = 0.9;

  private readonly heightField: HeightField;
  private readonly isOwned: () => boolean;
  private readonly snowLift: SnowLift;
  private readonly geometry: THREE.BufferGeometry; // turned about its middle, not its grip
  private readonly material: THREE.MeshStandardMaterial; // its own, the bone in her hand changes the model's
  private readonly corners: readonly THREE.Vector3[];
  private readonly drops: readonly Drop[];
  private readonly turn: THREE.Quaternion;
  private readonly spot: THREE.Vector3;
  private next: number;

  public readonly group: THREE.Group;

  public constructor({
    scene,
    heightField,
    model,
    isOwned,
    snowLift,
  }: BoneDropsSetup) {
    this.heightField = heightField;
    this.isOwned = isOwned;
    this.snowLift = snowLift;
    this.turn = new THREE.Quaternion();
    this.spot = new THREE.Vector3();
    this.next = 0;
    const source = BoneDrops.findMesh(model.scene);
    this.geometry = source.geometry
      .clone()
      .translate(0, -BONE.ground.middle, 0);
    const own = source.material;
    const hasMap =
      own instanceof THREE.MeshStandardMaterial ||
      own instanceof THREE.MeshLambertMaterial;
    this.material = new THREE.MeshStandardMaterial({
      map: hasMap ? own.map : null,
      roughness: 0.75,
      side: THREE.DoubleSide,
      shadowSide: THREE.BackSide,
    });
    const positions = this.geometry.getAttribute('position');
    this.corners = spreadCorners(positions, Array(positions.count).keys()).map(
      (i) => new THREE.Vector3().fromBufferAttribute(positions, i),
    );
    this.group = new THREE.Group();
    this.drops = [...Array(BoneDrops.MOST).keys()].map((i) =>
      this.createDrop(i),
    );
    scene.add(this.group);
  }

  public drop(club: THREE.Matrix4, yaw: number): void {
    const drop = this.drops[this.next];
    this.next = (this.next + 1) % BoneDrops.MOST;
    if (!drop) return;
    const { clubPush, clubSpin } = BONKIES.shatter;
    const { mesh, piece } = drop;
    this.turn.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
    club.decompose(piece.position, piece.quaternion, this.spot);
    piece.position.add(
      this.spot.set(0, BONE.ground.middle, 0).applyQuaternion(piece.quaternion),
    );
    piece.wake();
    piece.velocity.set(...clubPush).applyQuaternion(this.turn);
    piece.spin.set(...clubSpin).applyQuaternion(this.turn);
    drop.isLying = false;
    mesh.visible = true;
  }

  public inReach(feet: THREE.Vector3): string | null {
    return this.nearest(feet, BONE.ground.reach)?.mesh.name ?? null;
  }

  public take(id: string): void {
    const drop = this.drops.find(({ mesh }) => mesh.name === id);
    if (drop) drop.mesh.visible = false;
  }

  public nearestItem(feet: THREE.Vector3, within: number): ItemSpot | null {
    const drop = this.nearest(feet, within);
    if (!drop) return null;
    const { x, y, z } = drop.mesh.getWorldPosition(this.spot);
    return { kind: 'bone', id: drop.mesh.name, x, y, z };
  }

  public forEachGlint(visit: (x: number, y: number, z: number) => void): void {
    for (const { mesh, isLying } of this.drops) {
      if (!isLying || !mesh.visible) continue;
      for (const share of BONE.ground.glintsAlong) {
        const { x, y, z } = mesh.localToWorld(this.spot.set(0, share, 0));
        visit(x, y, z);
      }
    }
  }

  public update(delta: number, dust: BonkieDust): void {
    for (const drop of this.drops) {
      const { mesh, piece } = drop;
      if (!mesh.visible) continue;
      const { position, quaternion } = piece;
      const snow = this.snowLift(position.x, position.z);
      const ground = this.heightField.getHeight(position.x, position.z) + snow;
      if (!drop.isLying) {
        const landing = piece.update(delta, ground);
        if (landing > 0) dust.thud(position, ground, 0.2 + landing * 0.04);
        drop.isLying = piece.isStill;
        drop.snow = snow;
        mesh.quaternion.copy(quaternion);
      }
      mesh.position.copy(position);
      mesh.position.y += snow - drop.snow;
      if (!this.isOwned() || !piece.hasLanded) continue;
      mesh.visible = false;
      dust.burstBone(
        position,
        quaternion,
        piece.points,
        ground,
        BoneDrops.BREAK_SIZE,
      );
    }
  }

  public destroy(): void {
    this.group.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }

  private static findMesh(root: THREE.Object3D): THREE.Mesh {
    const mesh = root.getObjectsByProperty('isMesh', true)[0];
    if (!(mesh instanceof THREE.Mesh))
      throw new Error('The bone weapon has no mesh');
    return mesh as THREE.Mesh;
  }

  private createDrop(index: number): Drop {
    const mesh = new THREE.Mesh(this.geometry, this.material);
    mesh.name = `${BoneDrops.PREFIX}${String(index)}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.visible = false;
    this.group.add(mesh);
    const piece = new LoosePiece(this.corners.length);
    piece.points.forEach((point, i) => {
      const corner = this.corners[i];
      if (corner) point.copy(corner);
    });
    return { mesh, piece, isLying: false, snow: 0 };
  }

  private nearest(feet: THREE.Vector3, within: number): Drop | null {
    let nearest: Drop | null = null;
    let nearestDistance = within;
    for (const drop of this.drops) {
      if (!drop.isLying || !drop.mesh.visible) continue;
      const distance = drop.piece.position.distanceTo(feet);
      if (distance > nearestDistance) continue;
      nearest = drop;
      nearestDistance = distance;
    }
    return nearest;
  }
}
