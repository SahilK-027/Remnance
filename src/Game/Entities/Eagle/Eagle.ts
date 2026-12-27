import * as THREE from 'three';
import { EAGLE } from '../../../Config/eagle';
import type { EagleId, EagleSetup, EagleState } from '../../../Types/eagle';
import type { BirdClip } from '../../../Types/pets';
import { convert } from '../../Utils/shading';
import BirdClips from '../Pets/BirdClips';
import EagleBehaviour from './EagleBehaviour';
import EagleFlight from './EagleFlight';

export default class Eagle {
  private readonly events: EagleSetup['events'];
  private readonly materials: THREE.Material[];
  private readonly clips: BirdClips;
  private readonly flight: EagleFlight;
  private readonly behaviour: EagleBehaviour;
  private shown: number; // 0 gone, 1 fully seen
  private isTurning: boolean;

  public readonly id: EagleId;
  public readonly body: THREE.Object3D;

  public constructor({
    id,
    body,
    clips,
    texture,
    heightField,
    home,
    events,
  }: EagleSetup) {
    this.id = id;
    this.body = body;
    this.body.scale.setScalar(EAGLE.size);
    this.events = events;
    this.materials = [];
    this.flight = new EagleFlight(EAGLE.flight, heightField);
    this.behaviour = new EagleBehaviour(EAGLE.behaviour, this.flight, home);
    this.clips = new BirdClips(
      body,
      clips,
      EAGLE.clipEase,
      EAGLE.clips.soaring.name,
    );
    this.shown = 0;
    this.isTurning = false;

    this.setMaterials(texture);
    this.behaviour.flyIn();
  }

  public get state(): EagleState {
    return this.behaviour.state;
  }

  public update(delta: number, isDay: boolean): void {
    const step = delta / EAGLE.fadeTime;
    this.shown = THREE.MathUtils.clamp(
      this.shown + (isDay ? step : -step),
      0,
      1,
    );
    this.body.visible = this.shown > 0;
    if (!this.body.visible) return;
    for (const material of this.materials) material.opacity = this.shown;
    this.fly(delta);
  }

  public destroy(): void {
    this.clips.destroy();
    this.body.removeFromParent();
    this.body.traverse((child) => {
      if (child instanceof THREE.SkinnedMesh) child.skeleton.dispose();
    });
    for (const material of this.materials) material.dispose();
  }

  private setMaterials(texture: THREE.Texture | null): void {
    this.body.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = true;
      const source = child.material as THREE.MeshStandardMaterial;
      const material = convert(source, 'lambert');
      if (texture) material.map = texture;
      child.material = material;
      material.transparent = true;
      material.forceSinglePass = true;
      this.materials.push(material);
    });
  }

  private fly(delta: number): void {
    const { behaviour, flight, clips } = this;
    flight.update(delta, behaviour.update(delta));
    const act = clips.isPlayingOnce ? null : behaviour.takeAct(delta);
    if (act) clips.playOnce(EAGLE.acts[act], 0, EAGLE.clipEase);
    if (act === 'call') this.events.emit('called', flight.position);
    clips.update(delta, this.chooseClip());
    this.body.position.copy(flight.position);
    this.body.rotation.copy(flight.rotation);
  }

  private chooseClip(): BirdClip {
    const { state } = this.behaviour;
    const { turnRate } = this.flight;
    const { left, right, from, until } = EAGLE.turns;
    this.isTurning =
      state === 'gliding' &&
      Math.abs(turnRate) > (this.isTurning ? until : from);
    if (this.isTurning) return turnRate > 0 ? left : right;
    return EAGLE.clips[state];
  }
}
