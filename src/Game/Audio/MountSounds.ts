import type {
  FootSurface,
  GapRange,
  MountSoundsConfig,
  MountVoice,
  SoundHandle,
  SoundOptions,
  SoundPlayer,
  SoundPosition,
} from '../../Types/audio';
import type Mount from '../Systems/Mount/Mount';

interface MountSoundsSetup {
  readonly config: MountSoundsConfig;
  readonly sound: SoundPlayer;
  readonly surfaceAt: (x: number, y: number, z: number) => FootSurface;
}

export default class MountSounds {
  private static readonly HARD: readonly FootSurface[] = [
    'rock',
    'wood',
    'shrine_stone',
  ];

  private readonly config: MountSoundsConfig;
  private readonly sound: SoundPlayer;
  private readonly surfaceAt: MountSoundsSetup['surfaceAt'];
  private swimLoop: SoundHandle | null;
  private wornLoop: SoundHandle | null;
  private wasSwimming: boolean;
  private wasExhausted: boolean;
  private snortIn: number; // time until the next snort
  private neighIn: number;
  private gallopFor: number;
  private sinceNeigh: number;

  public constructor(setup: MountSoundsSetup) {
    this.config = setup.config;
    this.sound = setup.sound;
    this.surfaceAt = setup.surfaceAt;
    this.swimLoop = null;
    this.wornLoop = null;
    this.wasSwimming = false;
    this.wasExhausted = false;
    this.snortIn = MountSounds.roll(this.config.restSnortGap);
    this.neighIn = 0;
    this.gallopFor = 0;
    this.sinceNeigh = Infinity;
  }

  public onMount(at: SoundPosition): void {
    this.snort(at, true);
  }

  public onRear(at: SoundPosition): void {
    if (this.sinceNeigh > this.config.rearNeighGap) this.neigh(at);
    else this.snort(at, true);
  }

  public onSpook(at: SoundPosition): void {
    this.neigh(at);
  }

  public onAnswer(at: SoundPosition): void {
    this.neigh(at);
  }

  public onJump(at: SoundPosition): void {
    const { jumpSnortVolume, jumpSnortPitch, rideSnortGap } = this.config;
    this.say('rest', {
      position: at,
      volume: jumpSnortVolume,
      pitch: jumpSnortPitch,
    });
    this.snortIn = MountSounds.roll(rideSnortGap);
  }

  public onAttack(at: SoundPosition): void {
    const { fight, rideSnortGap } = this.config;
    this.sound.play('whoosh', { position: at });
    if (fight) this.sound.play(fight.attack, { position: at });
    this.snortIn = MountSounds.roll(rideSnortGap);
  }

  public onBitten(at: SoundPosition): void {
    const { fight } = this.config;
    if (fight) this.sound.play(fight.hurt, { position: at });
  }

  public onLand(at: SoundPosition): void {
    const { landVolume, landPitch } = this.config;
    this.sound.play('land', {
      position: at,
      volume: landVolume,
      pitch: landPitch,
    });
  }

  public onStep(at: SoundPosition, strength: number): void {
    const { step, hoofVolume, textureVolume, texturePitch } = this.config;
    const surface = this.surfaceAt(at.x, at.y, at.z);
    if (step && MountSounds.HARD.includes(surface)) {
      this.sound.play(step.hard, {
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
    if (isWater || !step) return;
    this.sound.play(step.soft, {
      position: at,
      volume: hoofVolume * strength,
    });
  }

  public update(delta: number, mount: Mount | null): void {
    if (!mount?.isAwake) {
      this.stopSwim();
      this.stopWorn();
      return;
    }
    const { swimMin, splashPitch } = this.config;
    const { x, y, z } = mount.group.position;
    const at = { x, y, z };

    if (mount.isSwimming && !this.wasSwimming)
      this.sound.play('splash_big', { position: at, pitch: splashPitch });
    this.wasSwimming = mount.isSwimming;

    if (mount.isExhausted && !this.wasExhausted)
      this.say('tired', { position: at });
    this.wasExhausted = mount.isExhausted;

    if (mount.isSwimming && mount.speed > swimMin) this.swim(at);
    else this.stopSwim();

    if (mount.isDowned) this.breatheWorn(at);
    else this.stopWorn();

    this.neighIn -= delta;
    this.sinceNeigh += delta;
    this.gallop(delta, mount, at);

    if (
      mount.isExhausted ||
      mount.isDowned ||
      !(mount.isRiding || mount.isResting)
    )
      return;
    this.snortIn -= delta;
    if (this.snortIn <= 0) this.snort(at, mount.isRiding);
  }

  public destroy(): void {
    this.stopSwim();
    this.stopWorn();
  }

  private static roll(gap: GapRange): number {
    return gap.min + Math.random() * gap.range;
  }

  private gallop(delta: number, mount: Mount, at: SoundPosition): void {
    if (mount.isGalloping) {
      if (this.gallopFor === 0 && this.neighIn <= 0) this.neigh(at);
      this.gallopFor += delta;
      return;
    }
    const isWinded = this.gallopFor > this.config.windedAfter;
    this.gallopFor = 0;
    if (isWinded && !mount.isExhausted) this.snort(at, mount.isRiding);
  }

  private say(kind: keyof MountVoice, options: SoundOptions): void {
    const { voice } = this.config;
    if (voice) this.sound.play(voice[kind], options);
  }

  private neigh(at: SoundPosition): void {
    this.say('call', { position: at });
    this.neighIn = MountSounds.roll(this.config.neighGap);
    this.sinceNeigh = 0;
  }

  private snort(at: SoundPosition, isRiding: boolean): void {
    const { rideSnortGap, restSnortGap, restCallChance } = this.config;
    const isCall =
      !isRiding && this.neighIn <= 0 && Math.random() < restCallChance;
    if (isCall) this.neigh(at);
    else this.say('rest', { position: at });
    this.snortIn = MountSounds.roll(isRiding ? rideSnortGap : restSnortGap);
  }

  private swim(at: SoundPosition): void {
    if (this.swimLoop) {
      this.swimLoop.setPosition(at);
      return;
    }
    const { swimVolume, swimPitch, loopFadeIn } = this.config;
    this.swimLoop = this.sound.loop('swim', {
      position: at,
      volume: swimVolume,
      pitch: swimPitch,
      fadeIn: loopFadeIn,
    });
  }

  private breatheWorn(at: SoundPosition): void {
    const { fight, loopFadeIn } = this.config;
    if (!fight) return;
    if (this.wornLoop) {
      this.wornLoop.setPosition(at);
      return;
    }
    this.wornLoop = this.sound.loop(fight.worn, {
      position: at,
      fadeIn: loopFadeIn,
    });
  }

  private stopWorn(): void {
    this.wornLoop?.stop(this.config.loopFadeOut);
    this.wornLoop = null;
  }

  private stopSwim(): void {
    this.swimLoop?.stop(this.config.loopFadeOut);
    this.swimLoop = null;
  }
}
