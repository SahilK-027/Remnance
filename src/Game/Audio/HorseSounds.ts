import { HORSE_SOUNDS } from '../../Config/audio';
import type {
  FootSurface,
  GapRange,
  SoundHandle,
  SoundPlayer,
  SoundPosition,
} from '../../Types/audio';
import type Horse from '../Systems/Horse/Horse';

interface HorseSoundsSetup {
  readonly sound: SoundPlayer;
  readonly surfaceAt: (x: number, y: number, z: number) => FootSurface;
}

export default class HorseSounds {
  private static readonly HARD: readonly FootSurface[] = [
    'rock',
    'wood',
    'shrine_stone',
  ];

  private readonly sound: SoundPlayer;
  private readonly surfaceAt: HorseSoundsSetup['surfaceAt'];
  private swimLoop: SoundHandle | null;
  private wasSwimming: boolean;
  private wasExhausted: boolean;
  private snortIn: number; // s until the next snort
  private neighIn: number; // s until a gallop may start with a neigh
  private gallopFor: number; // s of the current gallop
  private sinceNeigh: number; // s

  public constructor(setup: HorseSoundsSetup) {
    this.sound = setup.sound;
    this.surfaceAt = setup.surfaceAt;
    this.swimLoop = null;
    this.wasSwimming = false;
    this.wasExhausted = false;
    this.snortIn = HorseSounds.roll(HORSE_SOUNDS.restSnortGap);
    this.neighIn = 0;
    this.gallopFor = 0;
    this.sinceNeigh = Infinity;
  }

  public onMount(at: SoundPosition): void {
    this.snort(at, true);
  }

  public onRear(at: SoundPosition): void {
    if (this.sinceNeigh > HORSE_SOUNDS.rearNeighGap) this.neigh(at);
    else this.snort(at, true);
  }

  public onAnswer(at: SoundPosition): void {
    this.neigh(at);
  }

  public onJump(at: SoundPosition): void {
    const { jumpSnortVolume, jumpSnortPitch, rideSnortGap } = HORSE_SOUNDS;
    this.sound.play('horse_snort', {
      position: at,
      volume: jumpSnortVolume,
      pitch: jumpSnortPitch,
    });
    this.snortIn = HorseSounds.roll(rideSnortGap);
  }

  public onLand(at: SoundPosition): void {
    const { landVolume, landPitch } = HORSE_SOUNDS;
    this.sound.play('land', {
      position: at,
      volume: landVolume,
      pitch: landPitch,
    });
  }

  public onHoof(at: SoundPosition, strength: number): void {
    const { hoofVolume, textureVolume, texturePitch } = HORSE_SOUNDS;
    const surface = this.surfaceAt(at.x, at.y, at.z);
    if (HorseSounds.HARD.includes(surface)) {
      this.sound.play('hoof_hard', {
        position: at,
        volume: hoofVolume * strength,
      });
      return;
    }
    const isWater = surface === 'water';
    this.sound.play(`footstep_${surface}`, {
      position: at,
      volume: (isWater ? hoofVolume : textureVolume) * strength,
      pitch: texturePitch,
    });
    if (isWater) return;
    this.sound.play('hoof_soft', {
      position: at,
      volume: hoofVolume * strength,
    });
  }

  public update(delta: number, horse: Horse | null): void {
    if (!horse?.isAwake) {
      this.stopSwim();
      return;
    }
    const { swimMin, splashPitch } = HORSE_SOUNDS;
    const { x, y, z } = horse.group.position;
    const at = { x, y, z };

    if (horse.isSwimming && !this.wasSwimming)
      this.sound.play('splash_big', { position: at, pitch: splashPitch });
    this.wasSwimming = horse.isSwimming;

    if (horse.isExhausted && !this.wasExhausted)
      this.sound.play('horse_breath', { position: at });
    this.wasExhausted = horse.isExhausted;

    if (horse.isSwimming && horse.speed > swimMin) this.swim(at);
    else this.stopSwim();

    this.neighIn -= delta;
    this.sinceNeigh += delta;
    this.gallop(delta, horse, at);

    if (horse.isExhausted || !(horse.isRiding || horse.isResting)) return;
    this.snortIn -= delta;
    if (this.snortIn <= 0) this.snort(at, horse.isRiding);
  }

  public destroy(): void {
    this.stopSwim();
  }

  private static roll(gap: GapRange): number {
    return gap.min + Math.random() * gap.range;
  }

  private gallop(delta: number, horse: Horse, at: SoundPosition): void {
    if (horse.isGalloping) {
      if (this.gallopFor === 0 && this.neighIn <= 0) this.neigh(at);
      this.gallopFor += delta;
      return;
    }
    const isWinded = this.gallopFor > HORSE_SOUNDS.windedAfter;
    this.gallopFor = 0;
    if (isWinded && !horse.isExhausted) this.snort(at, horse.isRiding);
  }

  private neigh(at: SoundPosition): void {
    this.sound.play('horse_neigh', { position: at });
    this.neighIn = HorseSounds.roll(HORSE_SOUNDS.neighGap);
    this.sinceNeigh = 0;
  }

  private snort(at: SoundPosition, isRiding: boolean): void {
    const { rideSnortGap, restSnortGap } = HORSE_SOUNDS;
    this.sound.play('horse_snort', { position: at });
    this.snortIn = HorseSounds.roll(isRiding ? rideSnortGap : restSnortGap);
  }

  private swim(at: SoundPosition): void {
    if (this.swimLoop) {
      this.swimLoop.setPosition(at);
      return;
    }
    const { swimVolume, swimPitch, loopFadeIn } = HORSE_SOUNDS;
    this.swimLoop = this.sound.loop('swim', {
      position: at,
      volume: swimVolume,
      pitch: swimPitch,
      fadeIn: loopFadeIn,
    });
  }

  private stopSwim(): void {
    this.swimLoop?.stop(HORSE_SOUNDS.loopFadeOut);
    this.swimLoop = null;
  }
}
