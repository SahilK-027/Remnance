import type * as THREE from 'three';
import type { FireSoundConfig } from '../../Types/fire';
import type SoundEngine from './SoundEngine';
import type SoundLoop from './SoundLoop';

export default class FireSound {
  private static readonly STRENGTH_STEP = 0.03; // change before the volume is set again

  private readonly sound: SoundEngine;
  private readonly spot: THREE.Vector3;
  private readonly config: FireSoundConfig;
  private crackle: SoundLoop | null;
  private strength: number;

  public constructor(
    sound: SoundEngine,
    spot: THREE.Vector3,
    config: FireSoundConfig,
  ) {
    this.sound = sound;
    this.spot = spot;
    this.config = config;
    this.crackle = null;
    this.strength = 1;
  }

  public update(inyo: THREE.Vector3, isBurning: boolean, strength = 1): void {
    const { within, volume, pitch, fade } = this.config;
    const isHeard = isBurning && this.spot.distanceTo(inyo) < within;
    if (!isHeard) {
      this.crackle?.stop(fade);
      this.crackle = null;
      return;
    }
    if (!this.crackle) {
      this.strength = strength;
      this.crackle = this.sound.loop('torch', {
        position: this.spot,
        volume: volume * strength,
        pitch,
        fadeIn: fade,
      });
    } else if (Math.abs(strength - this.strength) > FireSound.STRENGTH_STEP) {
      this.strength = strength;
      this.crackle.setVolume(volume * strength, fade);
    }
  }

  public destroy(): void {
    this.crackle?.stop(0);
    this.crackle = null;
  }
}
