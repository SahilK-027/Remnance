import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const SAMPLE_RATE = 30; // samples per s of the mirrored clip
const SIDE_NAME = /^(Rig)([LR])(.*?)(_\d+)?$/;

function baseName(name: string): string {
  return name.replace(/_\d+$/, '');
}

function partnerName(name: string): string | null {
  const match = SIDE_NAME.exec(name);
  if (!match) return null;
  const [, prefix = '', side, rest = ''] = match;
  return `${prefix}${side === 'L' ? 'R' : 'L'}${rest}`;
}

function modelMatrix(
  object: THREE.Object3D,
  rootInverse: THREE.Matrix4,
  out: THREE.Matrix4,
): THREE.Matrix4 {
  return out.multiplyMatrices(rootInverse, object.matrixWorld);
}

export function mirrorClip(
  scene: THREE.Object3D,
  clip: THREE.AnimationClip,
  leftBone: RegExp,
  rightBone: RegExp,
): THREE.AnimationClip {
  const root = cloneSkinned(scene);
  root.updateMatrixWorld(true);
  const rootInverse = root.matrixWorld.clone().invert();
  const bones: THREE.Object3D[] = [];
  root.traverse((child) => {
    if (child instanceof THREE.Bone) bones.push(child);
  });
  const byBase = new Map(bones.map((bone) => [baseName(bone.name), bone]));
  const partners = bones.map((bone) => {
    const name = partnerName(bone.name);
    return name ? (byBase.get(baseName(name)) ?? bone) : bone;
  });
  const rest = bones.map((bone) =>
    modelMatrix(bone, rootInverse, new THREE.Matrix4()),
  );
  const left = bones.find((bone) => leftBone.test(bone.name));
  const right = bones.find((bone) => rightBone.test(bone.name));
  if (!left || !right) return clip.clone();
  const across = new THREE.Vector3()
    .setFromMatrixPosition(rest[bones.indexOf(left)] ?? new THREE.Matrix4())
    .sub(
      new THREE.Vector3().setFromMatrixPosition(
        rest[bones.indexOf(right)] ?? new THREE.Matrix4(),
      ),
    )
    .normalize();
  const mirror = new THREE.Matrix4().set(
    1 - 2 * across.x * across.x,
    -2 * across.x * across.y,
    -2 * across.x * across.z,
    0,
    -2 * across.y * across.x,
    1 - 2 * across.y * across.y,
    -2 * across.y * across.z,
    0,
    -2 * across.z * across.x,
    -2 * across.z * across.y,
    1 - 2 * across.z * across.z,
    0,
    0,
    0,
    0,
    1,
  );
  const frames = bones.map((bone, i) => {
    const partner = partners[i] ?? bone;
    const partnerRest = rest[bones.indexOf(partner)] ?? new THREE.Matrix4();
    return partnerRest
      .clone()
      .invert()
      .multiply(mirror)
      .multiply(rest[i] ?? new THREE.Matrix4());
  });
  const index = new Map(bones.map((bone, i) => [bone, i]));
  const mixer = new THREE.AnimationMixer(root);
  mixer
    .clipAction(clip)
    .setLoop(THREE.LoopOnce, 1)
    .play().clampWhenFinished = true;
  const count = Math.max(2, Math.ceil(clip.duration * SAMPLE_RATE) + 1);
  const times = new Float32Array(count);
  const positions = bones.map(() => new Float32Array(count * 3));
  const rotations = bones.map(() => new Float32Array(count * 4));
  const posed = bones.map(() => new THREE.Matrix4());
  const mirrored = bones.map(() => new THREE.Matrix4());
  const parentMatrix = new THREE.Matrix4();
  const local = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const previous = bones.map(() => new THREE.Quaternion());
  for (let frame = 0; frame < count; frame++) {
    const time = (frame / (count - 1)) * clip.duration;
    times[frame] = time;
    mixer.setTime(time);
    root.updateMatrixWorld(true);
    bones.forEach((bone, i) => {
      modelMatrix(bone, rootInverse, posed[i] ?? new THREE.Matrix4());
    });
    bones.forEach((bone, i) => {
      const partner = posed[index.get(partners[i] ?? bone) ?? i];
      mirrored[i]
        ?.copy(mirror)
        .multiply(partner ?? new THREE.Matrix4())
        .multiply(frames[i] ?? new THREE.Matrix4());
    });
    bones.forEach((bone, i) => {
      const parent = bone.parent;
      const parentIndex =
        parent instanceof THREE.Bone ? index.get(parent) : undefined;
      if (parentIndex !== undefined)
        parentMatrix.copy(mirrored[parentIndex] ?? parentMatrix);
      else if (parent) modelMatrix(parent, rootInverse, parentMatrix);
      else parentMatrix.identity();
      local
        .copy(parentMatrix)
        .invert()
        .multiply(mirrored[i] ?? local)
        .decompose(position, rotation, scale);
      const last = previous[i] ?? rotation;
      if (frame > 0 && last.dot(rotation) < 0) {
        rotation.set(-rotation.x, -rotation.y, -rotation.z, -rotation.w);
      }
      last.copy(rotation);
      position.toArray(positions[i] ?? [], frame * 3);
      rotation.toArray(rotations[i] ?? [], frame * 4);
    });
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(root);
  const tracks = bones.flatMap((bone, i) => [
    new THREE.VectorKeyframeTrack(
      `${bone.name}.position`,
      times,
      positions[i] ?? [],
    ),
    new THREE.QuaternionKeyframeTrack(
      `${bone.name}.quaternion`,
      times,
      rotations[i] ?? [],
    ),
  ]);
  return new THREE.AnimationClip(`${clip.name}Mirrored`, clip.duration, tracks);
}

export function liesLeftUp(
  scene: THREE.Object3D,
  clip: THREE.AnimationClip,
  leftBone: RegExp,
  rightBone: RegExp,
): boolean {
  const root = cloneSkinned(scene);
  const mixer = new THREE.AnimationMixer(root);
  mixer
    .clipAction(clip)
    .setLoop(THREE.LoopOnce, 1)
    .play().clampWhenFinished = true;
  mixer.setTime(clip.duration);
  root.updateMatrixWorld(true);
  let left = 0;
  let right = 0;
  const point = new THREE.Vector3();
  root.traverse((child) => {
    if (!(child instanceof THREE.Bone)) return;
    if (leftBone.test(child.name)) left = child.getWorldPosition(point).y;
    if (rightBone.test(child.name)) right = child.getWorldPosition(point).y;
  });
  mixer.stopAllAction();
  mixer.uncacheRoot(root);
  return left > right;
}
