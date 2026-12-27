import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { EAGLE } from '../../../Config/eagle';
import type { EagleId, EaglesEvents, EaglesSetup } from '../../../Types/eagle';
import EventEmitter from '../../Core/EventEmitter';
import { disposeModel } from '../../Utils/disposeModel';
import Eagle from './Eagle';

export default class Eagles {
  private static readonly DARK = 0.6; // share of the night where they leave the sky

  private readonly source: THREE.Object3D;

  public readonly root: THREE.Group;
  public readonly birds: readonly Eagle[];
  public readonly events: EventEmitter<EaglesEvents>;

  public constructor({
    scene,
    model,
    textures,
    heightField,
    shrines,
  }: EaglesSetup) {
    this.source = model.scene;
    this.root = new THREE.Group();
    this.root.name = 'Eagles';
    this.events = new EventEmitter();
    const clips = Eagles.shortenCall(model.animations);
    this.birds = EAGLE.birds.map(({ id, region }) => {
      const x = shrines[region * 2] ?? 0;
      const z = shrines[region * 2 + 1] ?? 0;
      return new Eagle({
        id,
        body: cloneSkinned(model.scene),
        clips,
        texture: textures[id],
        heightField,
        home: { x, y: heightField.getHeight(x, z), z },
        events: this.events,
      });
    });
    this.root.add(...this.birds.map((bird) => bird.body));
    scene.add(this.root);
  }

  public bodiesOf(id: EagleId): readonly THREE.Object3D[] {
    return this.birds.filter((bird) => bird.id === id).map((bird) => bird.body);
  }

  public update(delta: number, night: number): void {
    const isDay = night < Eagles.DARK;
    for (const bird of this.birds) bird.update(delta, isDay);
  }

  public destroy(): void {
    for (const bird of this.birds) bird.destroy();
    this.root.removeFromParent();
    disposeModel(this.source);
    this.events.destroy();
  }

  private static shortenCall(
    clips: readonly THREE.AnimationClip[],
  ): THREE.AnimationClip[] {
    return clips.map((clip) => {
      if (clip.name !== EAGLE.acts.call) return clip;
      const call = clip.clone();
      call.duration = EAGLE.callLength;
      return call;
    });
  }
}
