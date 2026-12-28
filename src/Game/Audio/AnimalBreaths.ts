import * as THREE from 'three';
import { ANIMAL_BREATHS } from '../../Config/audio';
import type { Breather, SoundPlayer } from '../../Types/audio';
import { rollRange } from '../Utils/random';

export default class AnimalBreaths {
  private readonly sound: SoundPlayer;
  private readonly at: THREE.Vector3;
  private readonly breathIn: Record<Breather, number>; // time until the next breath

  public constructor(sound: SoundPlayer) {
    this.sound = sound;
    this.at = new THREE.Vector3();
    this.breathIn = { horo: 0, kuma: 0, kiro: 0 };
  }

  public update(
    delta: number,
    animal: Breather,
    body: THREE.Object3D | null,
  ): void {
    if (!body) return;
    this.breathIn[animal] -= delta;
    if (this.breathIn[animal] > 0) return;
    const { gap, volume, pitch } = ANIMAL_BREATHS[animal];
    this.breathIn[animal] = rollRange(gap);
    const { x, y, z } = body.getWorldPosition(this.at);
    this.sound.play('animal_breath', {
      position: { x, y, z },
      volume,
      pitch,
    });
  }
}
