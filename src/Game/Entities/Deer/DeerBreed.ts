import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { DEER } from '../../../Config/deer';
import type { AnimalBody } from '../../../Types/animals';
import type {
  DeerBreedConfig,
  DeerClipName,
  DeerClips,
} from '../../../Types/deer';
import { disposeModel } from '../../Utils/disposeModel';
import { convert, isLit } from '../../Utils/shading';
import AnimalRig from '../Animals/AnimalRig';
import { liesLeftUp, mirrorClip } from '../Animals/mirrorClip';

export default class DeerBreed {
  private static readonly CLIP_NAMES: Readonly<
    Record<Exclude<DeerClipName, 'deathMirrored'>, string>
  > = {
    idle: 'Idle',
    look: 'IdleLook',
    alert: 'Alert',
    graze: 'Graze',
    walk: 'Walk',
    trot: 'Trot',
    sprint: 'Sprint',
    leap: 'Leap',
    death: 'Death',
    lieDown: 'LieDown',
    lie: 'Lie',
    standUp: 'StandUp',
    turnLeft: 'TurnLeft',
    turnRight: 'TurnRight',
  };
  private static readonly ROOT_TRACK = 'RigRoot.position'; // the holder moves the body instead
  private static readonly ROOT_TURN = 'RigRoot.quaternion'; // turn clips' body swing, the holder yaws instead

  private readonly scene: THREE.Object3D;
  private readonly rig: AnimalRig;
  private readonly materials: Map<THREE.Material, THREE.Material>; // the model's own → the lit one shared by the herd

  public readonly size: DeerBreedConfig;
  public readonly clips: DeerClips;
  public readonly hitPoints: readonly THREE.Vector3[];
  public readonly torso: THREE.Vector3;
  public readonly isDeathLeftUp: boolean; // the death clip leaves the left flank facing up

  public constructor(model: GLTF, size: DeerBreedConfig) {
    const { scene, animations } = model;
    const { leftSide, rightSide } = DEER.bones;
    this.scene = scene;
    this.size = size;
    this.materials = new Map();
    const clips = DeerBreed.readClips(animations);
    this.clips = {
      ...clips,
      deathMirrored: mirrorClip(scene, clips.death, leftSide, rightSide),
    };
    this.isDeathLeftUp = liesLeftUp(scene, clips.death, leftSide, rightSide);
    this.rig = new AnimalRig({
      scene,
      clip: this.clips.idle,
      headBones: DEER.bones.head,
      length: size.length,
      isPivotKept: true,
    });
    const middle = new THREE.Vector3(0, this.rig.height / 2, 0);
    const { pelvis, chest, head } = DEER.bones;
    this.hitPoints = [pelvis, chest, head].map(
      (bone) => this.rig.bodyPoint([bone]) ?? middle,
    );
    this.torso = this.rig.bodyPoint([pelvis, chest]) ?? middle;
  }

  public createBody(): AnimalBody {
    return this.rig.createBody((source) => this.lit(source));
  }

  public destroy(): void {
    for (const material of this.materials.values()) material.dispose();
    this.materials.clear();
    disposeModel(this.scene);
  }

  private lit(source: THREE.Material): THREE.Material {
    if (!isLit(source)) return source;
    let material = this.materials.get(source);
    if (!material) {
      material = convert(source, 'lambert');
      this.materials.set(source, material);
    }
    return material;
  }

  private static readClips(
    animations: readonly THREE.AnimationClip[],
  ): Omit<DeerClips, 'deathMirrored'> {
    const clips = {} as Record<DeerClipName, THREE.AnimationClip>;
    for (const [name, clipName] of Object.entries(DeerBreed.CLIP_NAMES)) {
      const source = animations.find((clip) => clip.name === clipName);
      if (!source) throw new Error(`Deer clip ${clipName} missing`);
      const clip = source.clone();
      clip.tracks = clip.tracks.filter(
        (track) => track.name !== DeerBreed.ROOT_TRACK,
      );
      for (const track of clip.tracks) {
        if (track.name === DeerBreed.ROOT_TURN) DeerBreed.holdFirstKey(track);
      }
      clips[name as DeerClipName] = clip;
    }
    return clips;
  }

  private static holdFirstKey(track: THREE.KeyframeTrack): void {
    const size = track.getValueSize();
    const { values } = track;
    for (let i = size; i < values.length; i++) {
      values[i] = values[i % size] ?? 0;
    }
  }
}
