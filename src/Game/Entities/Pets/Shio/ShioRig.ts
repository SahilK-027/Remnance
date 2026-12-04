import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { SHIO } from '../../../../Config/shio';
import type { ShioClip, ShioMovingClip } from '../../../../Types/shio';
import TurnBend from '../../Animals/TurnBend';

export default class ShioRig {
  private static readonly CLIP_NAMES: Readonly<Record<ShioClip, string>> = {
    idle: 'Otter_Idle',
    excited: 'Otter_Excited',
    eat: 'Otter_Eat',
    run: 'Otter_Run',
    sitDown: 'Otter_Sit_Down',
    sitIdle: 'Otter_Sit_Idle',
    sitUp: 'Otter_Sit_Up',
    swim: 'Otter_Swim_Surface',
    dive: 'Otter_Swim_Under',
  };
  private static readonly STILL = 0.2; // m/s, slower plays the moving clip at its still rate
  private static readonly MIN_RATE = 0.5;

  private readonly model: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions: Map<ShioClip, THREE.AnimationAction>;
  private readonly bend: TurnBend;
  private rate: number; // smoothed moving clip rate

  public readonly holder: THREE.Group;
  public readonly material: THREE.MeshStandardMaterial;
  public readonly head: THREE.Object3D;
  public readonly height: number; // m
  public current: ShioClip;

  public constructor(gltf: GLTF) {
    this.holder = new THREE.Group();
    this.holder.name = 'Shio';
    this.holder.rotation.order = 'YXZ';
    this.model = cloneSkinned(gltf.scene);
    const material = ShioRig.findMaterial(this.model);
    this.material = material.clone();
    this.material.color.setScalar(SHIO.furBrightness);
    this.model.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child as THREE.Mesh;
      mesh.material = this.material;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false; // skinned bounds are the bind pose; the clips move far off it
    });
    material.dispose();
    const scaler = new THREE.Group();
    scaler.add(this.model);
    this.holder.add(scaler);

    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = new Map();
    for (const [clip, name] of Object.entries(ShioRig.CLIP_NAMES)) {
      const source = THREE.AnimationClip.findByName(gltf.animations, name);
      if (source)
        this.actions.set(clip as ShioClip, this.mixer.clipAction(source));
    }
    this.current = 'idle';
    this.actions.get('idle')?.play();
    this.mixer.update(0);
    this.model.updateMatrixWorld(true);
    this.model.traverse((child) => {
      if (child instanceof THREE.SkinnedMesh) child.skeleton.update();
    });
    const box = new THREE.Box3().setFromObject(this.model, true);
    const size = box.getSize(new THREE.Vector3());
    const scale = SHIO.length / Math.max(size.z, 1e-3);
    scaler.scale.setScalar(scale);
    this.model.position.set(
      -(box.min.x + box.max.x) / 2,
      -box.min.y,
      -(box.min.z + box.max.z) / 2,
    );
    this.height = size.y * scale;
    this.bend = new TurnBend(this.model, SHIO.bend);
    const head = this.model.getObjectByName('head');
    if (!head) throw new Error('Shio has no head bone');
    this.head = head;
    this.rate = 1;
  }

  public get isPlaying(): boolean {
    return this.actions.get(this.current)?.isRunning() ?? false;
  }

  public play(clip: ShioClip, isLooping = true, fade = 0.3): number {
    const next = this.actions.get(clip);
    if (!next) return 0;
    const duration = next.getClip().duration;
    if (this.current === clip && (isLooping || next.isRunning()))
      return duration;
    const previous = this.actions.get(this.current);
    next.reset();
    next.setLoop(isLooping ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    next.clampWhenFinished = !isLooping;
    next.timeScale = ShioRig.isMoving(clip) ? this.rate : 1;
    next.play();
    if (previous && previous !== next)
      next.crossFadeFrom(previous, fade, false);
    this.current = clip;
    return duration;
  }

  public gait(
    clip: ShioMovingClip,
    speed: number,
    delta: number,
    stillRate = 1,
  ): void {
    this.play(clip, true, 0.25);
    const base = SHIO.clipSpeed[clip] * SHIO.length;
    const wanted =
      speed < ShioRig.STILL
        ? stillRate
        : THREE.MathUtils.clamp(
            speed / base,
            ShioRig.MIN_RATE,
            SHIO.maxTimeScale[clip],
          );
    this.rate += (wanted - this.rate) * (1 - Math.exp(-delta * SHIO.rateEase));
    const action = this.actions.get(clip);
    if (action) action.timeScale = this.rate;
  }

  public isMovingClip(): boolean {
    return ShioRig.isMoving(this.current);
  }

  public update(delta: number, look: number): void {
    this.mixer.update(delta);
    this.bend.update(delta, this.holder.rotation.y, look);
  }

  public resetBend(): void {
    this.bend.reset();
  }

  public destroy(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    this.holder.removeFromParent();
    this.material.map?.dispose();
    this.material.dispose();
  }

  private static findMaterial(
    model: THREE.Object3D,
  ): THREE.MeshStandardMaterial {
    const found: THREE.MeshStandardMaterial[] = [];
    model.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const material = (child as THREE.Mesh).material;
      if (material instanceof THREE.MeshStandardMaterial) found.push(material);
    });
    const first = found.at(0);
    if (!first) throw new Error('Shio has no fur material');
    return first;
  }

  private static isMoving(clip: ShioClip): clip is ShioMovingClip {
    return clip === 'run' || clip === 'swim' || clip === 'dive';
  }
}
