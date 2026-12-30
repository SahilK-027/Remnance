import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { ARCHERY } from '../../../Config/archery';
import { MASKS } from '../../../Config/masks';
import { SHIO } from '../../../Config/shio';
import type { ArrowKind, ArrowPreviewKit } from '../../../Types/archery';
import type { PreviewItem, PreviewPose } from '../../../Types/inventory';
import type { CompanionId, OutfitAsset } from '../../../Types/loadout';
import type { MaskShape } from '../../../Types/masks';
import PlayerFace from '../../Entities/Player/PlayerFace';
import ArrowTrail from '../../Systems/Archery/ArrowTrail';
import WindWisps from '../../Systems/Archery/WindWisps';
import { maskMaterial } from '../../Systems/Masks/readMasks';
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
  private static readonly TRAIL_LEAD = 0.07; // share of the arrow's length the trail reaches past its tip
  private static readonly ARROW_FLIGHT = new THREE.Vector3(1, 1, 0).normalize(); // tip at the top right, the same as on the icons
  private static readonly WEAPON_LEAN = new THREE.Vector3(
    0.7,
    1,
    0,
  ).normalize();
  private static readonly BOW_LEAN = -0.6; // top to the left
  private static readonly PLAYER_POSE: PreviewPose = {
    pose: 0.35,
    tilt: 0,
    viewYaw: -0.45,
    lift: 0,
    fitScale: 1,
  };
  private static readonly BUST_FROM = 0.45; // share of her height a mask preview starts at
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
    faces: THREE.Texture,
    baseMaps: ReadonlyMap<THREE.Material, THREE.Texture | null>,
    outfitAsset: OutfitAsset | null,
    outfit: THREE.Texture | null,
  ): PreviewItem {
    return this.finish(
      this.standing(model, faces, baseMaps, outfitAsset, outfit),
      PreviewModels.PLAYER_POSE,
    );
  }

  public masked(
    model: GLTF,
    faces: THREE.Texture,
    baseMaps: ReadonlyMap<THREE.Material, THREE.Texture | null>,
    outfitAsset: OutfitAsset | null,
    outfit: THREE.Texture | null,
    shape: MaskShape,
  ): PreviewItem {
    const posed = this.standing(model, faces, baseMaps, outfitAsset, outfit);
    const mask = new THREE.Mesh(shape.geometry, maskMaterial(shape));
    mask.material.fog = false;
    mask.frustumCulled = false;
    posed.root.getObjectByName(MASKS.bone)?.add(mask);
    const bounds = posed.bounds?.clone() ?? null;
    if (bounds)
      bounds.min.y = THREE.MathUtils.lerp(
        bounds.min.y,
        bounds.max.y,
        PreviewModels.BUST_FROM,
      );
    return this.finish({ ...posed, bounds }, PreviewModels.PLAYER_POSE);
  }

  public dish(model: THREE.Object3D): PreviewItem {
    const holder = new THREE.Group();
    holder.add(model);
    const box = new THREE.Box3().setFromObject(holder);
    const size = box.getSize(new THREE.Vector3());
    const radius = size.length() / 2;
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
      },
      size,
      update: () => undefined,
      dispose: () => {
        FoodModels.disposeOwn(holder);
      },
    };
  }

  public weapon(model: THREE.Object3D): PreviewItem {
    const weapon = PreviewModels.prepare(model);
    weapon.visible = true;
    weapon.quaternion.setFromUnitVectors(
      PreviewModels.UP,
      PreviewModels.WEAPON_LEAN,
    );
    return this.finish(
      { root: weapon, bounds: null, update: () => undefined },
      {
        pose: 0,
        tilt: 0,
        viewYaw: 0,
        lift: 0,
        fitScale: 1,
      },
    );
  }

  public bow(model: GLTF): PreviewItem {
    const bow = PreviewModels.prepare(model.scene);
    bow.visible = true;
    bow.updateMatrixWorld(true);
    PreviewModels.refreshSkin(bow);
    const size = new THREE.Box3()
      .setFromObject(bow, true)
      .getSize(new THREE.Vector3());
    const axes = [
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0, 0, 1),
    ].sort((a, b) => size.dot(b) - size.dot(a));
    const [length, depth] = axes;
    if (length && depth) {
      const across = new THREE.Vector3().crossVectors(depth, length);
      const upright = new THREE.Matrix4()
        .makeBasis(depth, length, across)
        .invert();
      bow.quaternion
        .setFromRotationMatrix(upright)
        .premultiply(
          new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 0, 1),
            -PreviewModels.BOW_LEAN,
          ),
        );
    }
    return this.finish(
      { root: bow, bounds: null, update: () => undefined },
      { pose: 0, tilt: 0, viewYaw: 0, lift: 0, fitScale: 1 },
    );
  }

  public arrow(kit: ArrowPreviewKit, kind: ArrowKind): PreviewItem {
    const group = new THREE.Group();
    const flight = PreviewModels.ARROW_FLIGHT;
    const arrow = PreviewModels.prepare(kit.model);
    const length = new THREE.Box3()
      .setFromObject(arrow)
      .getSize(new THREE.Vector3())
      .length();
    arrow.quaternion.setFromRotationMatrix(PreviewModels.arrowTurn(flight));
    group.add(arrow);
    const tip = flight
      .clone()
      .multiplyScalar(kit.tipDistance * ARCHERY.glowTipShare);
    if (kind !== 'basic') {
      const glow = new THREE.Sprite(kit.glows[kind]);
      glow.scale.setScalar(ARCHERY.glows[kind].size * length);
      glow.position.copy(tip);
      glow.quaternion.copy(arrow.quaternion);
      group.add(glow);
    }
    const isWind = kind === 'basic';
    const material = isWind
      ? PreviewModels.airMaterial(kit.trails.basic)
      : kit.trails[kind];
    const air = isWind ? PreviewModels.airMaterial(kit.wisps) : null;
    const wisps = air ? new WindWisps(air, flight, kit.tipDistance) : null;
    if (wisps) group.add(wisps.mesh);
    const trail = new ArrowTrail(material);
    const trailWidth = ARCHERY.trails[kind].width * length;
    const front = tip
      .clone()
      .addScaledVector(flight, PreviewModels.TRAIL_LEAD * length);
    trail.lay(
      front
        .clone()
        .addScaledVector(flight, -(1 + PreviewModels.TRAIL_LEAD) * length),
      front,
    );
    const eye = new THREE.Vector3(0, 0, 10);
    trail.update(eye, trailWidth);
    group.add(trail.mesh);
    const posed: Posed = {
      root: group,
      bounds: new THREE.Box3().setFromObject(arrow, true),
      update: () => undefined,
    };
    const item = this.finish(posed, {
      pose: 0,
      tilt: 0,
      viewYaw: 0,
      lift: 0,
      fitScale: 1,
    });
    return {
      ...item,
      update: (delta, time, camera) => {
        const clock = material.uniforms.uTime;
        if (clock) clock.value = time;
        if (air?.uniforms.uTime) air.uniforms.uTime.value = time;
        group.worldToLocal(camera.getWorldPosition(eye));
        trail.update(eye, trailWidth);
        item.update(delta, time, camera);
      },
      dispose: () => {
        trail.destroy();
        wisps?.destroy();
        air?.dispose();
        if (isWind) material.dispose();
        item.dispose();
      },
    };
  }

  private standing(
    model: GLTF,
    faces: THREE.Texture,
    baseMaps: ReadonlyMap<THREE.Material, THREE.Texture | null>,
    outfitAsset: OutfitAsset | null,
    outfit: THREE.Texture | null,
  ): Posed {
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
    const face = new PlayerFace(root, faces);
    face.wear(outfitAsset);
    const posed = this.animate(root, model.animations, ['idle'], 0);
    return {
      ...posed,
      update: (delta) => {
        posed.update(delta);
        face.update('calm', delta);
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
    const size = box.getSize(new THREE.Vector3());
    const radius = size.length() / 2;
    const holder = new THREE.Group();
    root.position.sub(centre);
    holder.add(root);
    holder.scale.setScalar(
      radius > 1e-6 ? (PreviewModels.FIT_RADIUS * pose.fitScale) / radius : 1,
    );
    return {
      holder,
      pose,
      size,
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

  private static arrowTurn(flight: THREE.Vector3): THREE.Matrix4 {
    const headBack = new THREE.Vector3(0, 0, -1);
    return new THREE.Matrix4().makeBasis(
      new THREE.Vector3().crossVectors(headBack, flight),
      headBack,
      flight,
    );
  }

  private static airMaterial(
    source: THREE.ShaderMaterial,
  ): THREE.ShaderMaterial {
    const { color, opacity } = ARCHERY.trails.basic;
    const material = source.clone();
    const { uColor, uOpacity } = material.uniforms;
    if (uColor) uColor.value = new THREE.Color(color);
    if (uOpacity) uOpacity.value = opacity;
    return material;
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
