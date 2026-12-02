import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { BATS } from '../../../Config/bats';
import lookEmissive from '../../../Shaders/Patches/BatLook/emissive.glsl';
import lookFragmentPars from '../../../Shaders/Patches/BatLook/fragmentPars.glsl';
import lookMap from '../../../Shaders/Patches/BatLook/map.glsl';
import outlineProject from '../../../Shaders/Patches/BatOutline/project.glsl';
import outlineVertexPars from '../../../Shaders/Patches/BatOutline/vertexPars.glsl';
import type { BatBody } from '../../../Types/bats';

export default class BatModel {
  private static readonly SPREAD_SAMPLES = 32; // flight clip times tried for the widest wings
  private static readonly THICKNESS_SHARE = 0.25; // of the body height a corpse lies above the ground
  private static readonly MIN_THICKNESS = 0.03; // m
  private static readonly EYE_FALLBACK = { up: 0.05, forward: 0.15 }; // share of the length when the head bone is missing

  private readonly source: THREE.Object3D;
  private readonly clip: THREE.AnimationClip;
  private readonly pivotQuaternion: THREE.Quaternion; // turns the model so tail to head is +Z and the back is +Y
  private readonly pivotOffset: THREE.Vector3; // m, centres the body on the holder
  private readonly eyePosition: THREE.Vector3; // m in holder space
  private readonly skins: THREE.MeshLambertMaterial[];
  private readonly outline: THREE.MeshBasicMaterial;
  private readonly eyeMaterial: THREE.SpriteMaterial;
  private readonly lookUniforms: {
    readonly uEye: THREE.IUniform<number>;
    readonly uVein: THREE.IUniform<number>;
    readonly uRim: THREE.IUniform<THREE.Color>;
    readonly uEyeColor: THREE.IUniform<THREE.Color>;
    readonly uVeinColor: THREE.IUniform<THREE.Color>;
  };
  private readonly rimNight: THREE.Color;

  public readonly scale: number;
  public readonly thickness: number; // m a corpse lies above the ground
  public readonly spreadTime: number; // s into the flight clip where the wings spread widest
  public readonly restDrop: number; // m the spread pose hangs below the holder
  public readonly restHalfWidth: number; // m, half the wingspan in the spread pose
  public readonly restHalfLength: number; // m, half the nose to tail length in the spread pose

  public constructor(model: GLTF, eyeTexture: THREE.Texture) {
    this.source = model.scene;
    const clip =
      model.animations.find((candidate) =>
        /flight|fly/i.test(candidate.name),
      ) ?? model.animations[0];
    if (!clip) throw new Error('Bat flight clip missing');
    this.clip = clip;

    const probe = cloneSkinned(this.source);
    const mixer = new THREE.AnimationMixer(probe);
    const action = mixer.clipAction(clip).play();
    mixer.update(0);
    probe.updateMatrixWorld(true);
    const head = BatModel.bone(probe, /^head_\d/i);
    this.pivotQuaternion = BatModel.frame(probe, head);

    const pivot = new THREE.Group();
    pivot.quaternion.copy(this.pivotQuaternion);
    pivot.add(probe);
    pivot.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(pivot, true);
    const size = box.getSize(new THREE.Vector3());
    this.scale = BATS.length / Math.max(1e-6, size.x);
    this.pivotOffset = box
      .getCenter(new THREE.Vector3())
      .multiplyScalar(-this.scale);
    this.thickness = Math.max(
      BatModel.MIN_THICKNESS,
      size.y * this.scale * BatModel.THICKNESS_SHARE,
    );
    this.eyePosition = head
      ? head
          .clone()
          .applyQuaternion(this.pivotQuaternion)
          .multiplyScalar(this.scale)
          .add(this.pivotOffset)
      : new THREE.Vector3(
          0,
          BatModel.EYE_FALLBACK.up,
          BATS.length * BatModel.EYE_FALLBACK.forward,
        );
    this.eyePosition.z += BATS.look.eyeOffset.forward;
    this.eyePosition.y += BATS.look.eyeOffset.up;

    this.spreadTime = BatModel.widestWings(probe, mixer, action, clip);
    action.time = this.spreadTime;
    mixer.update(0);
    pivot.updateMatrixWorld(true);
    const spread = new THREE.Box3().setFromObject(pivot, true);
    const offset = this.pivotOffset;
    this.restDrop = -(spread.min.y * this.scale + offset.y);
    this.restHalfWidth = Math.max(
      Math.abs(spread.min.x * this.scale + offset.x),
      Math.abs(spread.max.x * this.scale + offset.x),
    );
    this.restHalfLength = Math.max(
      Math.abs(spread.min.z * this.scale + offset.z),
      Math.abs(spread.max.z * this.scale + offset.z),
    );
    mixer.stopAllAction();
    mixer.uncacheRoot(probe);

    const look = BATS.look;
    this.rimNight = new THREE.Color(look.rimNight);
    this.lookUniforms = {
      uEye: { value: look.eye.day },
      uVein: { value: 0 },
      uRim: { value: new THREE.Color(look.rimDay) },
      uEyeColor: { value: new THREE.Color(look.eyeColor) },
      uVeinColor: { value: new THREE.Color(look.veinColor) },
    };
    const map = this.sourceMap();
    this.skins = look.variants.map((variant, index) =>
      this.createSkin(map, variant.body, variant.membrane, index),
    );
    this.outline = this.createOutline(probe);
    this.eyeMaterial = new THREE.SpriteMaterial({
      map: eyeTexture,
      color: new THREE.Color(look.eyeColor),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      toneMapped: false,
      fog: false,
    });
  }

  public setNight(night: number): void {
    const look = BATS.look;
    this.lookUniforms.uEye.value =
      look.eye.day + (look.eye.night - look.eye.day) * night;
    this.lookUniforms.uVein.value = look.veinNight * night;
    this.lookUniforms.uRim.value.set(look.rimDay).lerp(this.rimNight, night);
    this.eyeMaterial.color
      .set(look.eyeColor)
      .multiplyScalar(
        look.eyeSprite.day +
          (look.eyeSprite.night - look.eyeSprite.day) * night,
      );
  }

  public createBody(variant: number, size: number, clipTime: number): BatBody {
    const model = cloneSkinned(this.source);
    const skin = this.skins[variant] ?? this.skins[0];
    const meshes: THREE.Mesh[] = [];
    model.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child as THREE.Mesh;
      if (skin) mesh.material = skin;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      meshes.push(mesh);
    });
    for (const mesh of meshes) {
      if (!(mesh instanceof THREE.SkinnedMesh) || !mesh.parent) continue;
      const hull = new THREE.SkinnedMesh(mesh.geometry, this.outline);
      hull.bind(mesh.skeleton, mesh.bindMatrix);
      hull.frustumCulled = false;
      hull.position.copy(mesh.position);
      hull.quaternion.copy(mesh.quaternion);
      hull.scale.copy(mesh.scale);
      mesh.parent.add(hull);
    }
    const pivot = new THREE.Group();
    pivot.quaternion.copy(this.pivotQuaternion);
    pivot.scale.setScalar(this.scale);
    pivot.position.copy(this.pivotOffset);
    pivot.add(model);
    const holder = new THREE.Group();
    holder.rotation.order = 'YXZ';
    holder.scale.setScalar(size);
    holder.add(pivot);
    const eyes = new THREE.Sprite(this.eyeMaterial);
    eyes.position.copy(this.eyePosition);
    eyes.scale.set(BATS.look.eyeSpriteSize * 2, BATS.look.eyeSpriteSize, 1);
    eyes.renderOrder = 2;
    holder.add(eyes);
    const mixer = new THREE.AnimationMixer(model);
    const action = mixer.clipAction(this.clip).play();
    action.time = clipTime;
    return { holder, meshes, model, eyes, mixer, action };
  }

  public destroy(): void {
    for (const skin of this.skins) skin.dispose();
    this.outline.dispose();
    this.eyeMaterial.dispose();
  }

  private sourceMap(): THREE.Texture | null {
    const maps: THREE.Texture[] = [];
    this.source.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const material = (child as THREE.Mesh).material;
      const first = Array.isArray(material) ? material[0] : material;
      if (first && 'map' in first && first.map instanceof THREE.Texture) {
        maps.push(first.map);
      }
    });
    const [map] = maps;
    if (!map) return null;
    map.colorSpace = THREE.SRGBColorSpace;
    map.flipY = false;
    return map;
  }

  private createSkin(
    map: THREE.Texture | null,
    body: number,
    membrane: number,
    index: number,
  ): THREE.MeshLambertMaterial {
    const own = {
      uBody: { value: new THREE.Color(body) },
      uMembrane: { value: new THREE.Color(membrane) },
    };
    const skin = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide });
    skin.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.lookUniforms, own);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${lookFragmentPars}`)
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>\n${lookMap}`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>\n${lookEmissive}`,
        );
    };
    skin.customProgramCacheKey = () => `bat-look-${String(index)}`;
    return skin;
  }

  private createOutline(probe: THREE.Object3D): THREE.MeshBasicMaterial {
    let meshScale = 1;
    const scale = new THREE.Vector3();
    probe.traverse((child) => {
      if (child instanceof THREE.SkinnedMesh) {
        meshScale = child.getWorldScale(scale).x * this.scale;
      }
    });
    const width = { value: BATS.look.outlineWidth / Math.max(meshScale, 1e-6) };
    const outline = new THREE.MeshBasicMaterial({
      color: BATS.look.outline,
      side: THREE.BackSide,
    });
    outline.onBeforeCompile = (shader) => {
      shader.uniforms.uOutlineWidth = width;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${outlineVertexPars}`)
        .replace(
          '#include <project_vertex>',
          `${outlineProject}\n#include <project_vertex>`,
        );
    };
    outline.customProgramCacheKey = () => 'bat-outline';
    return outline;
  }

  private static widestWings(
    probe: THREE.Object3D,
    mixer: THREE.AnimationMixer,
    action: THREE.AnimationAction,
    clip: THREE.AnimationClip,
  ): number {
    let widest = -1;
    let time = 0;
    for (let k = 0; k < BatModel.SPREAD_SAMPLES; k++) {
      const at = (k / BatModel.SPREAD_SAMPLES) * clip.duration;
      action.time = at;
      mixer.update(0);
      probe.updateMatrixWorld(true);
      const left = BatModel.bone(probe, /^L_wing2_end/i);
      const right = BatModel.bone(probe, /^R_wing2_end/i);
      if (!left || !right) return 0;
      const span = left.distanceTo(right);
      if (span <= widest) continue;
      widest = span;
      time = at;
    }
    return time;
  }

  private static frame(
    probe: THREE.Object3D,
    head: THREE.Vector3 | null,
  ): THREE.Quaternion {
    const jaw = BatModel.bone(probe, /^Jaw_\d/i);
    const tail =
      BatModel.bone(probe, /^spine1_003_end/i) ??
      BatModel.bone(probe, /^spine1_back/i) ??
      BatModel.bone(probe, /^spine_base/i);
    const left = BatModel.bone(probe, /^L_wing2_end/i);
    const right = BatModel.bone(probe, /^R_wing2_end/i);
    const turn = new THREE.Quaternion();
    if (!head || !tail || !left || !right) return turn;
    const forward = head.clone().sub(tail).normalize();
    const side = left.clone().sub(right);
    side.addScaledVector(forward, -side.dot(forward)).normalize();
    const up = new THREE.Vector3().crossVectors(forward, side);
    if (jaw && jaw.clone().sub(head).dot(up) > 0) {
      up.negate();
      side.crossVectors(up, forward);
    }
    const basis = new THREE.Matrix4().makeBasis(side, up, forward);
    return turn.setFromRotationMatrix(basis).invert();
  }

  private static bone(
    root: THREE.Object3D,
    pattern: RegExp,
  ): THREE.Vector3 | null {
    const bones: THREE.Object3D[] = [];
    root.traverse((child) => {
      if (child instanceof THREE.Bone && pattern.test(child.name)) {
        bones.push(child as THREE.Object3D);
      }
    });
    const [bone] = bones;
    return bone ? bone.getWorldPosition(new THREE.Vector3()) : null;
  }
}
