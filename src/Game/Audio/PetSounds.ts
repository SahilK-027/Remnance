import * as THREE from 'three';
import { PET_SOUNDS } from '../../Config/audio';
import type { PetCaller, SoundPlayer } from '../../Types/audio';
import { rollRange } from '../Utils/random';

export default class PetSounds {
  private readonly sound: SoundPlayer;
  private readonly at: THREE.Vector3;
  private caller: PetCaller | null;
  private callIn: number; // time until the next call

  public constructor(sound: SoundPlayer) {
    this.sound = sound;
    this.at = new THREE.Vector3();
    this.caller = null;
    this.callIn = 0;
  }

  public flap(bird: 'mavi' | 'reva', at: THREE.Vector3): void {
    this.sound.play('pet_flap', { ...PET_SOUNDS.flaps[bird], position: at });
  }

  public update(
    delta: number,
    caller: PetCaller | null,
    body: THREE.Object3D | null,
  ): void {
    if (!caller || !body) {
      this.caller = null;
      return;
    }
    if (caller !== this.caller) {
      this.caller = caller;
      this.callIn = rollRange(PET_SOUNDS.first);
    }
    this.callIn -= delta;
    if (this.callIn > 0) return;
    const { againGap, calls } = PET_SOUNDS;
    const { name, gap, volume, pitch, again } = calls[caller];
    this.callIn = rollRange(Math.random() < again ? againGap : gap);
    const { x, y, z } = body.getWorldPosition(this.at);
    this.sound.play(name, { position: { x, y, z }, volume, pitch });
  }
}
