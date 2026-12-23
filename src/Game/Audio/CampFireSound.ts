import type * as THREE from 'three';
import { YUTA_CAMP } from '../../Config/yuta';
import type SoundEngine from './SoundEngine';
import type SoundLoop from './SoundLoop';

export default class CampFireSound {
  private readonly sound: SoundEngine;
  private readonly spot: THREE.Vector3;
  private crackle: SoundLoop | null;

  public constructor(sound: SoundEngine, spot: THREE.Vector3) {
    this.sound = sound;
    this.spot = spot;
    this.crackle = null;
  }

  public update(inyo: THREE.Vector3, isBurning: boolean): void {
    const { within, volume, pitch, fade } = YUTA_CAMP.fire.sound;
    const isHeard = isBurning && this.spot.distanceTo(inyo) < within;
    if (isHeard)
      this.crackle ??= this.sound.loop('torch', {
        position: this.spot,
        volume,
        pitch,
        fadeIn: fade,
      });
    else if (this.crackle) {
      this.crackle.stop(fade);
      this.crackle = null;
    }
  }

  public destroy(): void {
    this.crackle?.stop(0);
    this.crackle = null;
  }
}
