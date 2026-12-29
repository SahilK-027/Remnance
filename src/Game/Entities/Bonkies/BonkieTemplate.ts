import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { BONKIES } from '../../../Config/bonkies';
import type {
  BonkieEyeSpot,
  BonkiePart,
  BonkieShardSpan,
} from '../../../Types/bonkies';
import { spreadCorners } from './spreadCorners';

export default class BonkieTemplate {
  private static readonly PARTS: readonly (readonly [RegExp, BonkiePart])[] = [
    [/^Head$/, 'skull'],
    [/^Jaw$/, 'jaw'],
    [/^(Neck|Chest|Spine|Clavicle)/, 'ribs'],
    [/^(Hips|Coat|Flap|Sash|Hem|Root)/, 'hips'],
    [/^UpperArmL/, 'upperArmL'],
    [/^UpperArmR/, 'upperArmR'],
    [/^ForearmL/, 'forearmL'],
    [/^ForearmR/, 'forearmR'],
    [/^(Hand|Index|Middle|Outer|Thumb).*L$/, 'handL'],
    [/^(Hand|Index|Middle|Outer|Thumb).*R$/, 'handR'],
    [/^ThighL/, 'thighL'],
    [/^ThighR/, 'thighR'],
    [/^ShinL/, 'shinL'],
    [/^ShinR/, 'shinR'],
    [/^(Foot|Toes)L/, 'footL'],
    [/^(Foot|Toes)R/, 'footR'],
  ];

  private readonly source: THREE.Object3D;
  private readonly body: THREE.SkinnedMesh;

  public readonly animations: readonly THREE.AnimationClip[];
  public readonly map: THREE.Texture | null;
  public readonly shards: THREE.BufferGeometry; // the body again, each corner tied to the bones of its own part only
  public readonly spans: readonly BonkieShardSpan[];
  public readonly bonePart: readonly number[]; // index into spans, -1 for the club
  public readonly eyes: readonly BonkieEyeSpot[];

  public constructor({ scene, animations }: GLTF) {
    this.source = scene;
    this.animations = animations;
    this.body = BonkieTemplate.findBody(scene);
    const material = this.body.material;
    this.map =
      material instanceof THREE.MeshStandardMaterial ||
      material instanceof THREE.MeshBasicMaterial
        ? material.map
        : null;
    const boneParts = this.body.skeleton.bones.map(({ name }) =>
      BonkieTemplate.partOf(name),
    );
    const faces = this.sortFaces(boneParts);
    const parts = [...faces.keys()];
    this.bonePart = boneParts.map((part) => (part ? parts.indexOf(part) : -1));
    const positions = this.body.geometry.getAttribute('position');
    this.spans = parts.map((part) => ({
      part,
      corners: spreadCorners(positions, new Set(faces.get(part))),
    }));
    this.shards = this.createShards([...faces.values()]);
    this.eyes = this.findEyes(faces.get('skull') ?? []);
  }

  public static findBody(root: THREE.Object3D): THREE.SkinnedMesh {
    const body = root.getObjectsByProperty('isSkinnedMesh', true)[0];
    if (!(body instanceof THREE.SkinnedMesh))
      throw new Error('The Bonkie model has no skinned body');
    return body as THREE.SkinnedMesh;
  }

  public createModel(): THREE.Object3D {
    return cloneSkinned(this.source);
  }

  public destroy(): void {
    this.shards.dispose();
  }

  private static partOf(bone: string): BonkiePart | null {
    if (bone.startsWith('Club')) return null;
    const found = BonkieTemplate.PARTS.find(([rule]) => rule.test(bone));
    return found?.[1] ?? 'ribs';
  }

  private mainBone(vertex: number): number {
    const { skinIndex, skinWeight } = this.body.geometry.attributes;
    let heaviest = 0;
    let bone = 0;
    for (let k = 0; k < 4; k++) {
      const weight = skinWeight?.getComponent(vertex, k) ?? 0;
      if (weight <= heaviest) continue;
      heaviest = weight;
      bone = skinIndex?.getComponent(vertex, k) ?? 0;
    }
    return bone;
  }

  private sortFaces(
    boneParts: readonly (BonkiePart | null)[],
  ): Map<BonkiePart, number[]> {
    const { index } = this.body.geometry;
    if (!index) throw new Error('The Bonkie body has no index');
    const faces = new Map<BonkiePart, number[]>();
    for (let face = 0; face < index.count; face += 3) {
      const corners = [0, 1, 2].map((k) => index.getX(face + k));
      const [a, b, c] = corners.map(
        (vertex) => boneParts[this.mainBone(vertex)] ?? null,
      );
      const part = a === b || a === c ? a : b === c ? b : a;
      if (!part) continue;
      const list = faces.get(part);
      if (list) list.push(...corners);
      else faces.set(part, [...corners]);
    }
    return faces;
  }

  private createShards(faces: readonly number[][]): THREE.BufferGeometry {
    const taken: { readonly vertex: number; readonly part: number }[] = [];
    const indices: number[] = [];
    faces.forEach((corners, part) => {
      const copies = new Map<number, number>();
      for (const vertex of corners) {
        let copy = copies.get(vertex);
        if (copy === undefined) {
          copy = taken.length;
          copies.set(vertex, copy);
          taken.push({ vertex, part });
        }
        indices.push(copy);
      }
    });
    const shards = new THREE.BufferGeometry();
    shards.setIndex(indices);
    for (const name of ['position', 'normal', 'uv']) {
      const own = this.body.geometry.getAttribute(name);
      const values = taken.flatMap(({ vertex }) =>
        [...Array(own.itemSize).keys()].map((k) => own.getComponent(vertex, k)),
      );
      shards.setAttribute(
        name,
        new THREE.Float32BufferAttribute(values, own.itemSize),
      );
    }
    this.tieShards(shards, taken);
    return shards;
  }

  private tieShards(
    shards: THREE.BufferGeometry,
    taken: readonly { readonly vertex: number; readonly part: number }[],
  ): void {
    const { skinIndex, skinWeight } = this.body.geometry.attributes;
    const bones = new Uint16Array(taken.length * 4);
    const weights = new Float32Array(taken.length * 4);
    taken.forEach(({ vertex, part }, i) => {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        const bone = skinIndex?.getComponent(vertex, k) ?? 0;
        if (this.bonePart[bone] !== part) continue;
        const weight = skinWeight?.getComponent(vertex, k) ?? 0;
        bones[i * 4 + k] = bone;
        weights[i * 4 + k] = weight;
        sum += weight;
      }
      if (sum === 0) {
        bones[i * 4] = this.bonePart.indexOf(part);
        weights[i * 4] = 1;
        return;
      }
      for (let k = i * 4; k < i * 4 + 4; k++)
        weights[k] = (weights[k] ?? 0) / sum;
    });
    shards.setAttribute('skinIndex', new THREE.BufferAttribute(bones, 4));
    shards.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
  }

  private findEyes(skull: readonly number[]): readonly BonkieEyeSpot[] {
    const { spots, textureSize } = BONKIES.eyes;
    const [leftX, leftY, rightX, rightY] = spots;
    return [
      this.findEye(skull, leftX / textureSize, leftY / textureSize),
      this.findEye(skull, rightX / textureSize, rightY / textureSize),
    ];
  }

  private findEye(
    skull: readonly number[],
    u: number,
    v: number,
  ): BonkieEyeSpot {
    const { position, normal, uv } = this.body.geometry.attributes;
    if (!position || !normal || !uv)
      throw new Error('The Bonkie body has no texture coordinates');
    const spot = new THREE.Vector3(u, v, 0);
    const corners = [
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
    ] as const;
    const shares = new THREE.Vector3();
    const best = new THREE.Vector3();
    let bestFace = 0;
    let least = Infinity;
    for (let face = 0; face < skull.length; face += 3) {
      corners.forEach((corner, k) => {
        const vertex = skull[face + k] ?? 0;
        corner.set(uv.getX(vertex), uv.getY(vertex), 0);
      });
      if (!THREE.Triangle.getBarycoord(spot, ...corners, shares)) continue;
      const outside = -Math.min(shares.x, shares.y, shares.z, 0);
      if (outside >= least) continue;
      least = outside;
      bestFace = face;
      best.copy(shares);
    }
    const at = new THREE.Vector3();
    const outward = new THREE.Vector3();
    const sample = new THREE.Vector3();
    for (let k = 0; k < 3; k++) {
      const vertex = skull[bestFace + k] ?? 0;
      const share = best.getComponent(k);
      at.addScaledVector(sample.fromBufferAttribute(position, vertex), share);
      outward.addScaledVector(
        sample.fromBufferAttribute(normal, vertex),
        share,
      );
    }
    return { position: at, normal: outward.normalize() };
  }
}
