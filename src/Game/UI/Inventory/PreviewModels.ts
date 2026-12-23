import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { ARCHERY } from '../../../Config/archery';
import { SHIO } from '../../../Config/shio';
import type { ArrowKind, ArrowPreviewKit } from '../../../Types/archery';
import type { PreviewItem, PreviewPose } from '../../../Types/inventory';
import type { CompanionId } from '../../../Types/loadout';
import FoodModels from './FoodModels';

interface BoneTurn {
  readonly bone: THREE.Object3D;
  readonly axis: (out: THREE.Vector3) => THREE.Vector3;
  readonly degrees: () => number;
}

interface Posed {
  readonly root: THREE.Object3D;
  readonly bounds: THREE.Box3 | null; // whole-loop box of an animated model
  update: (delta: number) => void;
}

export default class PreviewModels {
  private static readonly FIT_RADIUS = 1.2;
  private static readonly CLIP_FPS = 24; // Blender frame numbers the icon poses were picked at
  private static readonly ICON_YAW = 0.64;
  private static readonly BIRD_YAW = 0.5;
  private static readonly BIRD_TILT = -0.3;
  private static readonly BOUNDS_SAMPLES = 12;
  private static readonly TALL = 1.8; // fitted height above which a model fills the column
  private static readonly TRAIL_POINTS = 40;
  private static readonly ARROW_FLIGHT = new THREE.Vector3(
    1,
    0.55,
    0,
  ).normalize(); // up-right across the view
  private static readonly UP = new THREE.Vector3(0, 1, 0);
  private static readonly SIDE = new THREE.Vector3(1, 0, 0);
  private static readonly TAIL_BONES = [
    'tail1',
    'tail2',
    'tail3',
    'tail4',
    'tail5',
    'tail6',
  ];
  private static readonly TAIL_CURL = [20, 22, 20, 15, 12, 9]; // deg per bone, curled toward the camera side
  private static readonly TAIL_WIGGLE = {
    every: [4, 9],
    duration: 1.2,
    swings: 4,
    amplitude: 0.18,
    weights: [0, 0, 0, 0.25, 0.6, 1], // share per bone, only the tip moves
  } as const;

  private readonly rootTurn: THREE.Quaternion;
  private readonly parentTurn: THREE.Quaternion;
  private readonly turn: THREE.Quaternion;
  private readonly axis: THREE.Vector3;

  public constructor() {
    this.rootTurn = new THREE.Quaternion();
    this.parentTurn = new THREE.Quaternion();
    this.turn = new THREE.Quaternion();
    this.axis = new THREE.Vector3();
  }

  public bird(model: GLTF, frame: number, fitScale: number): PreviewItem {
    const root = PreviewModels.prepare(model.scene);
    const posed = this.animate(
      root,
      model.animations,
      ['idle', 'fly', 'hover', 'loop'],
      frame,
    );
    return this.finish(posed, {
      pose: 0.5,
      tilt: PreviewModels.BIRD_TILT,
      viewYaw: PreviewModels.BIRD_YAW,
      lift: 0.3,
      fitScale,
      viewScale: 1,
      viewShiftX: 0,
    });
  }

  public horse(model: GLTF, clip: string): PreviewItem {
    const root = PreviewModels.prepare(model.scene);
    const posed = this.animate(root, model.animations, [clip], 0);
    return this.finish(posed, {
      pose: 0.6,
      tilt: 0,
      viewYaw: 0.6,
      lift: -1,
      fitScale: 1,
      viewScale: 1.4,
      viewShiftX: 0,
    });
  }

  public wolf(model: GLTF, coat: THREE.Texture): PreviewItem {
    const root = PreviewModels.prepare(model.scene);
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const material = child.material as THREE.MeshStandardMaterial;
      if (
        !material.name.toLowerCase().includes('body') &&
        !child.name.toLowerCase().includes('body')
      )
        return;
      material.map = coat;
      material.color.setRGB(1, 1, 1);
      material.needsUpdate = true;
    });
    const posed = this.animate(root, model.animations, ['LookAround'], 30);
    const chin = root.getObjectByName('Chin_014');
    const chinTip = root.getObjectByName('Chin_end_035');
    if (chin) {
      const calmJaw = chin.quaternion.clone();
      const play = posed.update;
      posed.update = (delta) => {
        play(delta);
        chin.quaternion.copy(calmJaw);
      };
    }
    const tip = new THREE.Vector3();
    const base = new THREE.Vector3();
    const inverse = new THREE.Matrix4();
    const jawHinge = (out: THREE.Vector3): THREE.Vector3 => {
      if (!chin || !chinTip) return out.copy(PreviewModels.SIDE);
      root.updateMatrixWorld(true);
      inverse.copy(root.matrixWorld).invert();
      tip.setFromMatrixPosition(chinTip.matrixWorld).applyMatrix4(inverse);
      base.setFromMatrixPosition(chin.matrixWorld).applyMatrix4(inverse);
      return out.crossVectors(PreviewModels.UP, tip.sub(base)).normalize();
    };
    const turns: [string, (out: THREE.Vector3) => THREE.Vector3, number][] = [
      ['Tail_1_031', PreviewModels.fixed(PreviewModels.SIDE), -17],
      ['Tail_2_032', PreviewModels.fixed(PreviewModels.SIDE), 25],
      ['Neck_1_00', PreviewModels.fixed(PreviewModels.UP), -15],
      ['Head_013', PreviewModels.fixed(PreviewModels.UP), -15],
    ];
    if (chin && chinTip) turns.push(['Chin_014', jawHinge, -3]);
    this.holdTurns(
      root,
      posed,
      turns.map(([name, axis, degrees]) => ({
        name,
        axis,
        degrees: () => degrees,
      })),
    );
    return this.finish(posed, {
      pose: PreviewModels.ICON_YAW,
      tilt: 0,
      viewYaw: PreviewModels.ICON_YAW,
      lift: 0,
      fitScale: 1,
      viewScale: 1.5,
      viewShiftX: -0.08,
    });
  }

  public shio(model: GLTF): PreviewItem {
    const root = PreviewModels.prepare(model.scene);
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const material = child.material as THREE.MeshStandardMaterial;
      material.color.setScalar(SHIO.furBrightness);
      material.metalness = 0;
      material.roughness = 0.85;
    });
    const posed = this.animate(root, model.animations, ['Otter_Sit_Idle'], 0);
    const wiggle = PreviewModels.tailWiggle(posed);
    const tip = new THREE.Vector3();
    const base = new THREE.Vector3();
    const inverse = new THREE.Matrix4();
    const wagAxis =
      (bone: THREE.Object3D) =>
      (out: THREE.Vector3): THREE.Vector3 => {
        const end = bone.children[0];
        if (!end) return out.copy(PreviewModels.SIDE);
        inverse.copy(root.matrixWorld).invert();
        tip.setFromMatrixPosition(end.matrixWorld).applyMatrix4(inverse);
        base.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(inverse);
        return out.crossVectors(PreviewModels.UP, tip.sub(base)).normalize();
      };
    const turns = PreviewModels.TAIL_BONES.map((name, index) => ({
      name,
      axis: PreviewModels.fixed(PreviewModels.UP),
      degrees: () => PreviewModels.TAIL_CURL[index] ?? 0,
    }));
    PreviewModels.TAIL_BONES.forEach((name, index) => {
      const bone = root.getObjectByName(name);
      if (bone)
        turns.push({ name, axis: wagAxis(bone), degrees: () => wiggle(index) });
    });
    this.holdTurns(root, posed, turns);
    return this.finish(posed, {
      pose: PreviewModels.ICON_YAW,
      tilt: 0,
      viewYaw: PreviewModels.ICON_YAW,
      lift: 0,
      fitScale: 1,
      viewScale: 1.2,
      viewShiftX: 0,
    });
  }

  public companion(
    id: CompanionId,
    models: {
      readonly mavi: GLTF;
      readonly reva: GLTF;
      readonly shio: GLTF;
      readonly wolf: GLTF;
      readonly horo: GLTF;
      readonly kuma: GLTF;
      readonly coat: THREE.Texture;
    },
  ): PreviewItem {
    if (id === 'mavi') return this.bird(models.mavi, 2, 1.45);
    if (id === 'reva') return this.bird(models.reva, 1, 1.2);
    if (id === 'shio') return this.shio(models.shio);
    if (id === 'horo') return this.horse(models.horo, 'LookAround');
    if (id === 'kuma') return this.horse(models.kuma, 'Idle');
    return this.wolf(models.wolf, models.coat);
  }

  public player(
    model: GLTF,
    baseMaps: ReadonlyMap<THREE.Material, THREE.Texture | null>,
    outfit: THREE.Texture | null,
  ): PreviewItem {
    const root = PreviewModels.prepare(model.scene, baseMaps);
    if (outfit) {
      root.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        const material = child.material as THREE.MeshStandardMaterial;
        if (!material.map) return;
        material.map = outfit;
        material.needsUpdate = true;
      });
    }
    const posed = this.animate(root, model.animations, ['idle'], 0);
    return this.finish(posed, {
      pose: 0.35,
      tilt: 0,
      viewYaw: -0.45,
      lift: 0,
      fitScale: 1,
      viewScale: 1,
      viewShiftX: 0,
    });
  }

  public dish(model: THREE.Object3D): PreviewItem {
    const holder = new THREE.Group();
    holder.add(model);
    const box = new THREE.Box3().setFromObject(holder);
    const radius = box.getSize(new THREE.Vector3()).length() / 2;
    model.position.sub(box.getCenter(new THREE.Vector3()));
    holder.scale.setScalar(
      radius > 1e-6 ? PreviewModels.FIT_RADIUS / radius : 1,
    );
    return {
      holder,
      pose: {
        pose: Number(model.userData.pose ?? 0),
        tilt: Number(model.userData.tilt ?? 0),
        viewYaw: 0,
        lift: 0,
        fitScale: 1,
        viewScale: 1,
        viewShiftX: 0,
      },
      isTall: false,
      update: () => undefined,
      dispose: () => {
        FoodModels.disposeOwn(holder);
      },
    };
  }

  public arrow(kit: ArrowPreviewKit, kind: ArrowKind): PreviewItem {
    const group = new THREE.Group();
    const flight = PreviewModels.ARROW_FLIGHT;
    const arrow = PreviewModels.prepare(kit.model);
    const length = new THREE.Box3()
      .setFromObject(arrow)
      .getSize(new THREE.Vector3())
      .length();
    arrow.quaternion.setFromUnitVectors(kit.axis, flight);
    group.add(arrow);
    const tip = flight
      .clone()
      .multiplyScalar(kit.tipDistance * ARCHERY.glowTipShare);
    if (kind !== 'basic') {
      const glow = new THREE.Sprite(kit.glows[kind]);
      glow.scale.setScalar(ARCHERY.glows[kind].size * length);
      glow.position.copy(tip);
      group.add(glow);
    }
    const material = kit.trails[kind];
    const count = PreviewModels.TRAIL_POINTS;
    const positions = new Float32Array(count * 6);
    const alphas = new Float32Array(count * 2);
    const distances = new Float32Array(count * 2);
    const sides = new Float32Array(count * 2);
    const index: number[] = [];
    for (let i = 0; i < count; i++) {
      const share = i / (count - 1);
      const alpha = THREE.MathUtils.smoothstep(share, 0, 0.45);
      alphas[i * 2] = alpha;
      alphas[i * 2 + 1] = alpha;
      distances[i * 2] = share;
      distances[i * 2 + 1] = share;
      sides[i * 2] = 1;
      sides[i * 2 + 1] = -1;
      if (i < count - 1)
        index.push(
          i * 2,
          i * 2 + 1,
          i * 2 + 2,
          i * 2 + 2,
          i * 2 + 1,
          i * 2 + 3,
        );
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geometry.setAttribute('aDistance', new THREE.BufferAttribute(distances, 1));
    geometry.setAttribute('aSide', new THREE.BufferAttribute(sides, 1));
    geometry.setIndex(index);
    const ribbon = new THREE.Mesh(geometry, material);
    ribbon.frustumCulled = false;
    ribbon.renderOrder = ARCHERY.trailRenderOrder;
    group.add(ribbon);
    const eye = new THREE.Vector3();
    const right = new THREE.Vector3();
    const point = new THREE.Vector3();
    const halfWidth = ARCHERY.trails[kind].width * length * 0.5;
    const rebuild = (camera: THREE.Camera | null): void => {
      if (camera) group.worldToLocal(camera.getWorldPosition(eye));
      else eye.set(0, 0, 10);
      for (let i = 0; i < count; i++) {
        const share = i / (count - 1);
        point.copy(tip).addScaledVector(flight, -(1 - share) * length);
        right.copy(eye).sub(point).cross(flight);
        if (right.lengthSq() < 1e-10) right.set(0, 0, 1);
        else right.normalize();
        const width =
          halfWidth *
          THREE.MathUtils.smoothstep(share, 0, 0.55) *
          (0.7 + 0.3 * (1 - share));
        const offset = i * 6;
        positions[offset] = point.x + right.x * width;
        positions[offset + 1] = point.y + right.y * width;
        positions[offset + 2] = point.z + right.z * width;
        positions[offset + 3] = point.x - right.x * width;
        positions[offset + 4] = point.y - right.y * width;
        positions[offset + 5] = point.z - right.z * width;
      }
      const position = geometry.getAttribute('position');
      position.needsUpdate = true;
    };
    rebuild(null);
    const posed: Posed = { root: group, bounds: null, update: () => undefined };
    const item = this.finish(posed, {
      pose: 0,
      tilt: 0,
      viewYaw: 0,
      lift: 0,
      fitScale: 1,
      viewScale: 1,
      viewShiftX: 0,
    });
    return {
      ...item,
      update: (delta, time, camera) => {
        const clock = material.uniforms.uTime;
        if (clock) clock.value = time;
        rebuild(camera);
        item.update(delta, time, camera);
      },
      dispose: () => {
        geometry.dispose();
        item.dispose();
      },
    };
  }

  private animate(
    root: THREE.Object3D,
    clips: readonly THREE.AnimationClip[],
    prefer: readonly string[],
    frame: number,
  ): Posed {
    const lower = prefer.map((word) => word.toLowerCase());
    const clip =
      clips.find((candidate) => lower.includes(candidate.name.toLowerCase())) ??
      clips.find((candidate) =>
        lower.some((word) => candidate.name.toLowerCase().includes(word)),
      ) ??
      clips[0];
    if (!clip) return { root, bounds: null, update: () => undefined };
    const mixer = new THREE.AnimationMixer(root);
    const action = mixer.clipAction(clip).play();
    action.time = frame / PreviewModels.CLIP_FPS;
    mixer.update(0);
    const bounds = new THREE.Box3();
    const pose = new THREE.Box3();
    const start = action.time;
    for (let sample = 0; sample < PreviewModels.BOUNDS_SAMPLES; sample++) {
      action.time = (sample / PreviewModels.BOUNDS_SAMPLES) * clip.duration;
      mixer.update(0);
      PreviewModels.refreshSkin(root);
      bounds.union(pose.setFromObject(root, true));
    }
    action.time = start;
    mixer.update(0);
    return {
      root,
      bounds,
      update: (delta) => {
        mixer.update(delta);
      },
    };
  }

  private holdTurns(
    root: THREE.Object3D,
    posed: Posed,
    turns: readonly {
      readonly name: string;
      readonly axis: (out: THREE.Vector3) => THREE.Vector3;
      readonly degrees: () => number;
    }[],
  ): void {
    const list: BoneTurn[] = [];
    for (const turn of turns) {
      const bone = root.getObjectByName(turn.name);
      if (bone) list.push({ bone, axis: turn.axis, degrees: turn.degrees });
    }
    const bones = [...new Set(list.map((turn) => turn.bone))];
    const clipPose = bones.map((bone) => bone.quaternion.clone());
    const turned = bones.map((bone) => bone.quaternion.clone());
    const apply = (): void => {
      bones.forEach((bone, index) => {
        const held = turned[index];
        const clip = clipPose[index];
        if (!held || !clip) return;
        if (bone.quaternion.equals(held)) bone.quaternion.copy(clip);
        clip.copy(bone.quaternion);
      });
      root.updateMatrixWorld(true);
      root.getWorldQuaternion(this.rootTurn).invert();
      for (const { bone, axis, degrees } of list) {
        const parent = bone.parent;
        if (!parent) continue;
        this.parentTurn
          .copy(this.rootTurn)
          .multiply(parent.getWorldQuaternion(this.turn));
        this.turn.setFromAxisAngle(
          axis(this.axis),
          THREE.MathUtils.degToRad(degrees()),
        );
        const local = this.parentTurn
          .clone()
          .invert()
          .multiply(this.turn)
          .multiply(this.parentTurn);
        bone.quaternion.premultiply(local);
        bone.updateMatrixWorld(true);
      }
      bones.forEach((bone, index) => turned[index]?.copy(bone.quaternion));
    };
    apply();
    const play = posed.update;
    posed.update = (delta) => {
      play(delta);
      apply();
    };
  }

  private finish(posed: Posed, pose: PreviewPose): PreviewItem {
    const { root } = posed;
    root.updateMatrixWorld(true);
    PreviewModels.refreshSkin(root);
    const box =
      posed.bounds?.clone() ?? new THREE.Box3().setFromObject(root, true);
    const centre = box.getCenter(new THREE.Vector3());
    const radius = box.getSize(new THREE.Vector3()).length() / 2;
    const holder = new THREE.Group();
    root.position.sub(centre);
    holder.add(root);
    holder.scale.setScalar(
      radius > 1e-6 ? (PreviewModels.FIT_RADIUS * pose.fitScale) / radius : 1,
    );
    const height = box.getSize(new THREE.Vector3()).y * holder.scale.x;
    return {
      holder,
      pose,
      isTall: height > PreviewModels.TALL,
      update: (delta) => {
        posed.update(delta);
      },
      dispose: () => {
        PreviewModels.disposeMaterials(holder);
      },
    };
  }

  private static fixed(
    axis: THREE.Vector3,
  ): (out: THREE.Vector3) => THREE.Vector3 {
    return (out) => out.copy(axis);
  }

  private static tailWiggle(posed: Posed): (bone: number) => number {
    const wiggle = PreviewModels.TAIL_WIGGLE;
    const nextGap = (): number =>
      wiggle.every[0] + Math.random() * (wiggle.every[1] - wiggle.every[0]);
    let wait = nextGap();
    let elapsed = -1;
    let envelope = 0;
    let progress = 0;
    const play = posed.update;
    posed.update = (delta) => {
      play(delta);
      envelope = 0;
      if (elapsed < 0) {
        wait -= delta;
        if (wait > 0) return;
        elapsed = 0;
      }
      elapsed += delta;
      if (elapsed >= wiggle.duration) {
        elapsed = -1;
        wait = nextGap();
        return;
      }
      progress = elapsed / wiggle.duration;
      envelope = Math.sin(Math.PI * progress);
    };
    return (bone) =>
      THREE.MathUtils.radToDeg(
        wiggle.amplitude *
          (wiggle.weights[bone] ?? 0) *
          envelope *
          Math.sin(2 * Math.PI * wiggle.swings * progress - bone * 0.6),
      );
  }

  private static prepare(
    source: THREE.Object3D,
    baseMaps: ReadonlyMap<THREE.Material, THREE.Texture | null> = new Map(),
  ): THREE.Object3D {
    const root = cloneSkinned(source);
    root.position.set(0, 0, 0);
    root.quaternion.identity();
    const strays: THREE.Object3D[] = [];
    const owned = new Map<THREE.Material, THREE.Material>();
    root.traverse((child) => {
      if (
        child instanceof THREE.Light ||
        child instanceof THREE.Sprite ||
        child instanceof THREE.Points ||
        child instanceof THREE.Line
      ) {
        strays.push(child);
        return;
      }
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child as THREE.Mesh;
      const isHeld =
        baseMaps.size > 0 &&
        !Array.isArray(mesh.material) &&
        !baseMaps.has(mesh.material);
      if (isHeld) {
        strays.push(mesh);
        return;
      }
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      const own = (material: THREE.Material): THREE.Material => {
        let copy = owned.get(material);
        if (!copy) {
          copy = material.clone();
          if ('fog' in copy) copy.fog = false;
          const base = baseMaps.get(material);
          if (base !== undefined && copy instanceof THREE.MeshStandardMaterial)
            copy.map = base;
          owned.set(material, copy);
        }
        return copy;
      };
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(own)
        : own(mesh.material);
    });
    for (const stray of strays) stray.removeFromParent();
    return root;
  }

  private static refreshSkin(root: THREE.Object3D): void {
    root.updateMatrixWorld(true);
    root.traverse((child) => {
      if (child instanceof THREE.SkinnedMesh) child.skeleton.update();
    });
  }

  private static disposeMaterials(root: THREE.Object3D): void {
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child as THREE.Mesh;
      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      for (const material of materials)
        if (!(material instanceof THREE.ShaderMaterial)) material.dispose();
    });
  }
}
