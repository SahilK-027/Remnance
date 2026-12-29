import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { WOLVES } from '../../../Config/wolves';
import cut from '../../../Shaders/Patches/WolfLook/cut.glsl';
import fragmentPars from '../../../Shaders/Patches/WolfLook/fragmentPars.glsl';
import glow from '../../../Shaders/Patches/WolfLook/glow.glsl';
import iris from '../../../Shaders/Patches/WolfLook/iris.glsl';
import irisEmissive from '../../../Shaders/Patches/WolfLook/irisEmissive.glsl';
import vertex from '../../../Shaders/Patches/WolfLook/vertex.glsl';
import vertexPars from '../../../Shaders/Patches/WolfLook/vertexPars.glsl';
import type { SoundName, SoundPlayer } from '../../../Types/audio';
import type {
  WolfBodyHit,
  WolfContact,
  WolfLookUniforms,
  WolfPawSink,
  WolfPlayOptions,
} from '../../../Types/wolves';
import FootPlant from '../../Sim/Movement/FootPlant';
import TurnBend from '../Animals/TurnBend';
import NeckBand from './NeckBand';
import type WolfTemplate from './WolfTemplate';

export default class WolfRig {
  private static readonly VOICE_LIFT = 0.6;

  private static readonly EYE_MATERIAL = 'Mt_Eye';
  private static readonly TORSO_CONTACTS: readonly (readonly [
    string,
    number,
  ])[] = [
    ['Spine_2_04', 0.25],
    ['Waist_020', 0.195],
    ['Arm_1_L_05', 0.099],
    ['Leg_1_L_021', 0.086],
  ]; // bone, distance down to the skin under it in Death's last frame
  private static readonly LIMB_CONTACTS: readonly (readonly [
    string,
    number,
  ])[] = [
    ['Head_013', 0.195],
    ['Nose_019', 0.058],
    ['Ear_L_015', 0.067],
    ['Tail_1_031', 0.182],
    ['Tail_2_032', 0.144],
    ['Toe_1_FL_08', 0.06],
    ['Toe_1_FR_012', 0.075],
    ['Toe_1_BL_024', 0.052],
    ['Toe_1_BR_029', 0.083],
  ];
  private static readonly HEAD_BONE = 'Head_013';
  private static readonly TELEPORT_SPEED = 25; // the body that is a warp, not a stride
  private static readonly DETERMINANT_EPSILON = 1e-9;
  private static readonly TEMPO_SPREAD = 0.06; // ± share each wolf's clips run off normal speed

  private readonly sound: SoundPlayer;
  private readonly voicePosition: THREE.Vector3;
  private readonly template: WolfTemplate;
  private readonly isStandard: boolean; // Standard coat and eyes, else Lambert
  private readonly scaler: THREE.Group;
  private readonly body: THREE.SkinnedMesh | null;
  private readonly bones: Map<string, THREE.Bone>;
  private readonly bend: TurnBend;
  private readonly pawBones: THREE.Object3D[];
  private readonly hasFeet: boolean;
  private readonly plant: FootPlant;
  private readonly pawHeights: Float32Array;
  private readonly pawAlong: Float32Array;
  private readonly pawSpots: Float32Array; // world x, z per pad
  private readonly boneMatrices: {
    mesh: THREE.Matrix4;
    bone: THREE.Matrix4;
    out: THREE.Matrix4;
  };
  private readonly boneWeights: Map<number, number>;
  private readonly hit: WolfBodyHit;
  private folded: Float32Array; // per bone, mesh world times bind inverse times bone world times bone inverse times bind
  private skinned: Float32Array; // world positions of this frame's pose
  private skinFrame: number;
  private current: THREE.AnimationAction | null;
  private band: NeckBand | null;
  private lastX: number;
  private lastZ: number;
  private readonly tempo: number; // this wolf's own clip speed, so a pack never runs in step

  public readonly holder: THREE.Group;
  public readonly model: THREE.Object3D;
  public readonly meshes: THREE.Mesh[];
  public readonly mixer: THREE.AnimationMixer;
  public readonly uniforms: WolfLookUniforms;
  public readonly restTorso: readonly WolfContact[];
  public readonly restLimbs: readonly WolfContact[];
  public readonly skeletonBones: readonly THREE.Bone[];
  public readonly headBones: ReadonlySet<number>;
  public coat: THREE.Texture;
  public currentName: string;
  public sizeScale: number; // this wolf's size over the template
  public pawSink: WolfPawSink | null;

  public constructor(
    template: WolfTemplate,
    coat: THREE.Texture,
    sizeScale: number,
    sound: SoundPlayer,
    isStandard = true,
  ) {
    this.template = template;
    this.sound = sound;
    this.voicePosition = new THREE.Vector3();
    this.isStandard = isStandard;
    this.coat = coat;
    this.sizeScale = sizeScale;
    this.tempo = 1 + (Math.random() * 2 - 1) * WolfRig.TEMPO_SPREAD;
    this.uniforms = {
      uIris: { value: new THREE.Color(WOLVES.irisColor) },
      uGlow: { value: WOLVES.eyeGlow.day },
      uCutOn: { value: 0 },
      uCutY: { value: 0 },
      uCutDirection: { value: -1 },
      uEdge: { value: new THREE.Color(WOLVES.edgeColor) },
      uFlash: { value: 0 },
    };
    this.holder = new THREE.Group();
    this.holder.rotation.order = 'YXZ';
    this.scaler = new THREE.Group();
    this.scaler.scale.setScalar(template.scale * sizeScale);
    const offset = new THREE.Group();
    offset.position.copy(template.offset);
    const pivot = new THREE.Group();
    pivot.rotation.y = template.pivotYaw;
    this.model = cloneSkinned(template.scene);
    pivot.add(this.model);
    offset.add(pivot);
    this.scaler.add(offset);
    this.holder.add(this.scaler);

    this.meshes = [];
    let body: THREE.SkinnedMesh | null = null;
    this.model.traverse((child) => {
      if (!(child instanceof THREE.SkinnedMesh)) return;
      child.frustumCulled = false;
      child.castShadow = true;
      const source = child.material as THREE.MeshStandardMaterial;
      const isEye = source.name === WolfRig.EYE_MATERIAL;
      child.material = this.createMaterial(
        isEye ? source.map : coat,
        isEye,
        isEye ? WOLVES.eyeRoughness : WOLVES.roughness,
      );
      if (!isEye) body = child;
      this.meshes.push(child);
    });
    this.body = body;
    this.bones = new Map();
    this.model.traverse((child) => {
      if (child instanceof THREE.Bone)
        this.bones.set(child.name, child as THREE.Bone);
    });
    this.restTorso = this.contacts(WolfRig.TORSO_CONTACTS);
    this.restLimbs = this.contacts(WolfRig.LIMB_CONTACTS);
    const found = this.body as THREE.SkinnedMesh | null;
    this.skeletonBones = found?.skeleton.bones ?? [];
    const head = new Set<number>();
    this.bones.get(WolfRig.HEAD_BONE)?.traverse((child) => {
      const index = this.skeletonBones.findIndex((bone) => bone === child);
      if (index >= 0) head.add(index);
    });
    this.headBones = head;
    this.bend = new TurnBend(this.model, WOLVES.bend);

    this.pawSink = null;
    this.pawBones = (template.paws ?? []).flatMap((paw) => {
      const bone = this.bones.get(paw.bone);
      return bone ? [bone] : [];
    });
    this.hasFeet =
      !!template.paws && this.pawBones.length === template.paws.length;
    this.plant = new FootPlant(4);
    this.pawHeights = new Float32Array(4);
    this.pawAlong = new Float32Array(4);
    this.pawSpots = new Float32Array(8);
    this.lastX = Number.NaN;
    this.lastZ = Number.NaN;

    this.boneMatrices = {
      mesh: new THREE.Matrix4(),
      bone: new THREE.Matrix4(),
      out: new THREE.Matrix4(),
    };
    this.boneWeights = new Map();
    this.hit = { distance: 0, point: new THREE.Vector3(), bone: -1 };
    this.folded = new Float32Array(0);
    this.skinned = new Float32Array(0);
    this.skinFrame = -1;

    this.mixer = new THREE.AnimationMixer(this.model);
    for (const clip of template.clips.values()) this.mixer.clipAction(clip);
    this.current = null;
    this.currentName = '';
    this.band = null;
  }

  public get length(): number {
    return WOLVES.length * this.sizeScale;
  }

  public get height(): number {
    return this.template.height * this.sizeScale;
  }

  public get headForward(): number {
    return this.template.headLocal.z * this.sizeScale;
  }

  public get bodyHeight(): number {
    return this.template.bodyCentre.y * this.sizeScale;
  }

  public get head(): THREE.Object3D | null {
    return this.bones.get(WolfRig.HEAD_BONE) ?? null;
  }

  public get bandParts(): readonly THREE.Mesh[] {
    return this.band?.parts ?? [];
  }

  public attachBand(
    source: THREE.Object3D,
    texture: THREE.Texture,
    roughness: number,
  ): void {
    if (this.band || !this.body) return;
    this.band = new NeckBand(
      source,
      this.body,
      this.bones,
      this.createMaterial(texture, false, roughness),
    );
  }

  public setShadows(on: boolean): void {
    for (const mesh of this.meshes) mesh.castShadow = on;
    this.band?.setShadows(on);
  }

  public play(name: string, options: WolfPlayOptions = {}): number {
    const clip = this.template.clips.get(name);
    if (!clip) return 0;
    const {
      loop = true,
      fade = 0.3,
      timeScale = 1,
      restart = false,
      from = 0,
      isSilent = false,
    } = options;
    const action = this.mixer.clipAction(clip);
    action.timeScale = timeScale * this.tempo;
    if (this.current === action && !restart) return clip.duration;
    action.reset();
    action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    action.time = (loop ? Math.random() : from) * clip.duration;
    action.clampWhenFinished = !loop;
    action.enabled = true;
    action.setEffectiveWeight(1);
    action.play();
    if (this.current && this.current !== action) {
      if (fade > 0) this.current.crossFadeTo(action, fade, false);
      else this.current.stop();
    }
    this.current = action;
    this.currentName = name;
    if (!isSilent) this.voice(name);
    return clip.duration;
  }

  public finishCurrent(): void {
    const action = this.current;
    if (!action) return;
    this.mixer.stopAllAction();
    action.play();
    action.time = action.getClip().duration;
    this.mixer.update(0);
  }

  public setTimeScale(scale: number): void {
    if (this.current) this.current.timeScale = scale * this.tempo;
  }

  public clipSpeed(name: keyof typeof WOLVES.clipSpeed): number {
    return (
      (WOLVES.clipSpeed[name] * WOLVES.length * this.sizeScale) /
      WOLVES.clipSpeedLength
    );
  }

  public setSize(sizeScale: number): void {
    this.sizeScale = sizeScale;
    this.scaler.scale.setScalar(this.template.scale * sizeScale);
  }

  public setCoat(coat: THREE.Texture): void {
    this.coat = coat;
    const material = this.body?.material;
    if (!(material instanceof THREE.Material) || !('map' in material)) return;
    if (material.map === coat) return;
    material.map = coat;
    material.needsUpdate = true;
  }

  public resetBend(): void {
    this.bend.reset();
  }

  public raycastBody(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    frame: number,
  ): WolfBodyHit | null {
    const mesh = this.body;
    const index = mesh?.geometry.index;
    if (!mesh || !index) return null;
    if (frame < 0 || this.skinFrame !== frame) {
      this.skin(mesh);
      this.skinFrame = frame;
    }
    const points = this.skinned;
    const corners = index.array;
    const { x: originX, y: originY, z: originZ } = origin;
    const { x: dirX, y: dirY, z: dirZ } = direction;
    let bestDistance = length;
    let bestFace = -1;
    for (let face = 0; face < corners.length; face += 3) {
      const a = (corners[face] ?? 0) * 3;
      const b = (corners[face + 1] ?? 0) * 3;
      const c = (corners[face + 2] ?? 0) * 3;
      const ax = points[a] ?? 0;
      const ay = points[a + 1] ?? 0;
      const az = points[a + 2] ?? 0;
      const e1x = (points[b] ?? 0) - ax;
      const e1y = (points[b + 1] ?? 0) - ay;
      const e1z = (points[b + 2] ?? 0) - az;
      const e2x = (points[c] ?? 0) - ax;
      const e2y = (points[c + 1] ?? 0) - ay;
      const e2z = (points[c + 2] ?? 0) - az;
      const px = dirY * e2z - dirZ * e2y;
      const py = dirZ * e2x - dirX * e2z;
      const pz = dirX * e2y - dirY * e2x;
      const determinant = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(determinant) < WolfRig.DETERMINANT_EPSILON) continue;
      const inverse = 1 / determinant;
      const tx = originX - ax;
      const ty = originY - ay;
      const tz = originZ - az;
      const u = (tx * px + ty * py + tz * pz) * inverse;
      if (u < 0 || u > 1) continue;
      const qx = ty * e1z - tz * e1y;
      const qy = tz * e1x - tx * e1z;
      const qz = tx * e1y - ty * e1x;
      const v = (dirX * qx + dirY * qy + dirZ * qz) * inverse;
      if (v < 0 || u + v > 1) continue;
      const distance = (e2x * qx + e2y * qy + e2z * qz) * inverse;
      if (distance < 0 || distance >= bestDistance) continue;
      bestDistance = distance;
      bestFace = face;
    }
    if (bestFace < 0) return null;
    const { skinIndex, skinWeight } = mesh.geometry.attributes;
    if (!skinIndex || !skinWeight) return null;
    this.boneWeights.clear();
    for (let corner = 0; corner < 3; corner++) {
      const vertexIndex = corners[bestFace + corner] ?? 0;
      for (let k = 0; k < 4; k++) {
        const weight = skinWeight.getComponent(vertexIndex, k);
        if (weight <= 0) continue;
        const bone = skinIndex.getComponent(vertexIndex, k);
        this.boneWeights.set(bone, (this.boneWeights.get(bone) ?? 0) + weight);
      }
    }
    let bone = -1;
    let heaviest = 0;
    for (const [candidate, weight] of this.boneWeights) {
      if (weight > heaviest) {
        heaviest = weight;
        bone = candidate;
      }
    }
    this.hit.distance = bestDistance;
    this.hit.point.copy(origin).addScaledVector(direction, bestDistance);
    this.hit.bone = bone;
    return this.hit;
  }

  public update(delta: number, look = 0): void {
    this.mixer.update(delta);
    this.bend.update(delta, this.holder.rotation.y, look);
    if (this.pawSink && this.hasFeet) this.updateFeet(delta, this.pawSink);
  }

  public destroy(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    for (const mesh of [...this.meshes, ...this.bandParts]) {
      const material = mesh.material;
      if (material instanceof THREE.Material) material.dispose();
    }
    this.band?.destroy();
    this.holder.removeFromParent();
  }

  private createMaterial(
    map: THREE.Texture | null,
    isEye: boolean,
    roughness: number,
  ): THREE.MeshLambertMaterial | THREE.MeshStandardMaterial {
    const material = this.isStandard
      ? new THREE.MeshStandardMaterial({
          map,
          roughness,
          metalness: 0,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${vertexPars}`)
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>\n${vertex}`,
        );
      let fragment = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${fragmentPars}`)
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>\n${cut}`,
        )
        .replace(
          '#include <opaque_fragment>',
          `#include <opaque_fragment>\n${glow}`,
        );
      if (isEye) {
        fragment = fragment
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>\n${iris}`,
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>\n${irisEmissive}`,
          );
      }
      shader.fragmentShader = fragment;
    };
    const kind = this.isStandard ? 'standard' : 'lambert';
    material.customProgramCacheKey = () =>
      `${isEye ? 'wolf-eye' : 'wolf-coat'}-${kind}`;
    return material;
  }

  private contacts(
    list: readonly (readonly [string, number])[],
  ): WolfContact[] {
    return list.flatMap(([name, depth]) => {
      const bone = this.bones.get(name);
      return bone ? [{ bone, depth }] : [];
    });
  }

  private skin(mesh: THREE.SkinnedMesh): void {
    this.holder.updateMatrixWorld(true);
    const { skeleton } = mesh;
    const boneCount = skeleton.bones.length;
    if (this.folded.length < boneCount * 16)
      this.folded = new Float32Array(boneCount * 16);
    const folded = this.folded;
    const { mesh: meshMatrix, bone: boneMatrix, out } = this.boneMatrices;
    meshMatrix.multiplyMatrices(mesh.matrixWorld, mesh.bindMatrixInverse);
    for (let i = 0; i < boneCount; i++) {
      const bone = skeleton.bones[i];
      const inverse = skeleton.boneInverses[i];
      if (!bone || !inverse) continue;
      boneMatrix
        .multiplyMatrices(bone.matrixWorld, inverse)
        .multiply(mesh.bindMatrix);
      out.multiplyMatrices(meshMatrix, boneMatrix);
      folded.set(out.elements, i * 16);
    }
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    if (!position || !skinIndex || !skinWeight) return;
    const positions = position.array;
    const indices = skinIndex.array;
    const weights = skinWeight.array;
    const count = position.count;
    if (this.skinned.length < count * 3)
      this.skinned = new Float32Array(count * 3);
    const skinned = this.skinned;
    for (let v = 0; v < count; v++) {
      const x = positions[v * 3] ?? 0;
      const y = positions[v * 3 + 1] ?? 0;
      const z = positions[v * 3 + 2] ?? 0;
      let outX = 0;
      let outY = 0;
      let outZ = 0;
      for (let k = 0; k < 4; k++) {
        const weight = weights[v * 4 + k] ?? 0;
        if (weight <= 0) continue;
        const o = (indices[v * 4 + k] ?? 0) * 16;
        outX +=
          weight *
          ((folded[o] ?? 0) * x +
            (folded[o + 4] ?? 0) * y +
            (folded[o + 8] ?? 0) * z +
            (folded[o + 12] ?? 0));
        outY +=
          weight *
          ((folded[o + 1] ?? 0) * x +
            (folded[o + 5] ?? 0) * y +
            (folded[o + 9] ?? 0) * z +
            (folded[o + 13] ?? 0));
        outZ +=
          weight *
          ((folded[o + 2] ?? 0) * x +
            (folded[o + 6] ?? 0) * y +
            (folded[o + 10] ?? 0) * z +
            (folded[o + 14] ?? 0));
      }
      skinned[v * 3] = outX;
      skinned[v * 3 + 1] = outY;
      skinned[v * 3 + 2] = outZ;
    }
  }

  private updateFeet(delta: number, sink: WolfPawSink): void {
    const config = WOLVES.paws;
    const paws = this.template.paws;
    const holder = this.holder;
    if (!paws || delta <= 0) return;
    if (!sink.near(holder.position.x, holder.position.z)) {
      this.plant.reset();
      this.lastX = Number.NaN;
      return;
    }
    const scale = this.template.scale * this.sizeScale;
    for (const bone of this.pawBones) bone.updateWorldMatrix(true, false);
    const frame = holder.matrixWorld.elements;
    const worldX = frame[12];
    const worldY = frame[13];
    const worldZ = frame[14];
    for (let k = 0; k < 4; k++) {
      const bone = this.pawBones[k];
      const paw = paws[k];
      if (!bone || !paw) continue;
      const e = bone.matrixWorld.elements;
      const { x: lx, y: ly, z: lz } = paw.local;
      const x = e[0] * lx + e[4] * ly + e[8] * lz + e[12];
      const y = e[1] * lx + e[5] * ly + e[9] * lz + e[13];
      const z = e[2] * lx + e[6] * ly + e[10] * lz + e[14];
      const dx = x - worldX;
      const dy = y - worldY;
      const dz = z - worldZ;
      this.pawHeights[k] =
        dx * frame[4] + dy * frame[5] + dz * frame[6] - paw.standing * scale;
      this.pawAlong[k] = dx * frame[8] + dy * frame[9] + dz * frame[10];
      this.pawSpots[k * 2] = x;
      this.pawSpots[k * 2 + 1] = z;
    }
    let bodySpeed = 0;
    if (Number.isFinite(this.lastX)) {
      bodySpeed = Math.hypot(worldX - this.lastX, worldZ - this.lastZ) / delta;
    }
    this.lastX = worldX;
    this.lastZ = worldZ;
    if (bodySpeed > WolfRig.TELEPORT_SPEED) {
      this.plant.reset();
      return;
    }
    const size = this.sizeScale * (WOLVES.length / config.referenceLength);
    const heading = Math.atan2(frame[10], frame[8]);
    this.plant.update(
      delta,
      this.pawHeights,
      this.pawAlong,
      config.band * size,
      config.swing * size,
      (k) => {
        const paw = paws[k];
        if (!paw || bodySpeed < config.minSpeed) return;
        const isRun = this.currentName === 'Run';
        const half = 0.5 * scale * config.size;
        sink.paw(
          this.pawSpots[k * 2] ?? 0,
          this.pawSpots[k * 2 + 1] ?? 0,
          heading,
          paw.length * half,
          paw.width * half,
          isRun ? 1 : 0,
          isRun ? config.depthRun : config.depthWalk,
        );
      },
    );
  }

  private voice(clip: string): void {
    const name = WolfRig.voiceFor(clip);
    if (!name) return;
    const at = this.holder.getWorldPosition(this.voicePosition);
    at.y += WolfRig.VOICE_LIFT * this.sizeScale;
    this.sound.play(name, {
      position: at,
      pitch: (clip === 'Death' ? 0.85 : 1) / this.sizeScale,
    });
  }

  private static voiceFor(clip: string): SoundName | null {
    if (clip.startsWith('Attack')) return 'wolf_snarl_bark';
    if (clip === 'Roar') {
      return Math.random() < 0.5 ? 'wolf_growl' : 'wolf_snarl_bark';
    }
    if (clip === 'Notice') return 'wolf_growl';
    if (clip === 'Flinch' || clip === 'Death') return 'wolf_yelp';
    if (clip === 'Howl') return 'wolf_howl';
    return null;
  }
}
