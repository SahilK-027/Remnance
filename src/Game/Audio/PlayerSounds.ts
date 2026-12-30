import * as THREE from 'three';
import { PLAYER_SOUNDS } from '../../Config/audio';
import { BOAT } from '../../Config/boat';
import { TERRAIN } from '../../Config/terrain';
import { WATER } from '../../Config/water';
import type {
  FootSurface,
  PlayerSoundsEvents,
  SoundHandle,
  SoundName,
  SoundPlayer,
  SoundPosition,
} from '../../Types/audio';
import EventEmitter from '../Core/EventEmitter';
import type Physics from '../Core/Physics/Physics';
import type Player from '../Entities/Player/Player';
import type World from '../World/World';

interface Foot {
  readonly bone: THREE.Object3D;
  low: number;
  isArmed: boolean;
}

interface PlayerSoundsSetup {
  readonly sound: SoundPlayer;
  readonly world: World;
  readonly physics: Physics;
  readonly isInHall: () => boolean;
  readonly hallWaterLevel: () => number | null; // null in a hall without water
  readonly boatSpeed: () => number;
  readonly isThreatened: () => boolean;
}

type PlayerLoop =
  | 'swim'
  | 'slide_rock'
  | 'slide_snow'
  | 'fall_wind'
  | 'glide_wind'
  | 'glider_flutter'
  | 'boat_hull'
  | 'boat_wheels'
  | 'dock_lap';

export default class PlayerSounds {
  private static readonly FEET = ['mixamorigLeftFoot', 'mixamorigRightFoot'];

  private readonly sound: SoundPlayer;
  private readonly world: World;
  private readonly physics: Physics;
  private readonly isInHall: () => boolean;
  private readonly hallWaterLevel: () => number | null;
  private readonly boatSpeed: () => number;
  private readonly isThreatened: () => boolean;
  private readonly loops: Map<PlayerLoop, SoundHandle>;
  private readonly bonePosition: THREE.Vector3;
  private readonly position: { x: number; y: number; z: number };
  private player: Player | null;
  private feet: Foot[];
  private jumps: number;
  private untilCreak: number; // steps on wood
  private idle: number;
  private untilBeat: number;
  private beatsLeft: number;
  private lastHearts: number;
  private wasSwimming: boolean;
  private wasInHallWater: boolean;
  private wasGliding: boolean;
  private wasDowned: boolean;
  private wasExhausted: boolean;
  private wasHanging: boolean;
  private wasSlipping: boolean;
  private wasThreatened: boolean;
  private sinceSurprised: number;
  private wasBowOut: boolean;
  private wasDrawing: boolean;

  public readonly events: EventEmitter<PlayerSoundsEvents>;

  public constructor(setup: PlayerSoundsSetup) {
    this.events = new EventEmitter();
    this.sound = setup.sound;
    this.world = setup.world;
    this.physics = setup.physics;
    this.isInHall = setup.isInHall;
    this.hallWaterLevel = setup.hallWaterLevel;
    this.boatSpeed = setup.boatSpeed;
    this.isThreatened = setup.isThreatened;
    this.loops = new Map();
    this.bonePosition = new THREE.Vector3();
    this.position = { x: 0, y: 0, z: 0 };
    this.player = null;
    this.feet = [];
    this.jumps = 0;
    this.untilCreak = PLAYER_SOUNDS.creak.every[0];
    this.idle = 0;
    this.untilBeat = 0;
    this.beatsLeft = 0;
    this.lastHearts = 0;
    this.wasSwimming = false;
    this.wasInHallWater = false;
    this.wasGliding = false;
    this.wasDowned = false;
    this.wasExhausted = false;
    this.wasHanging = false;
    this.wasSlipping = false;
    this.wasThreatened = false;
    this.sinceSurprised = Infinity;
    this.wasBowOut = false;
    this.wasDrawing = false;
  }

  public attach(player: Player): void {
    this.player = player;
    this.feet = PlayerSounds.FEET.map((name) => ({
      bone: player.bone(name),
      low: Infinity,
      isArmed: false,
    }));
    this.lastHearts = player.hearts;
  }

  public onJump(): void {
    const at = this.here();
    if (!at) return;
    this.sound.play('cloth', { position: at, volume: 0.6 });
    this.jumps++;
    if (this.jumps % PLAYER_SOUNDS.jumpVoiceEvery === 1) {
      this.sound.play('inyo_jump', { position: at, volume: 0.8 });
    }
  }

  public onLand(strength: number): void {
    const at = this.here();
    if (!at) return;
    const surface = this.surfaceAt(at.x, at.y, at.z);
    this.sound.play(PlayerSounds.footstep(surface), {
      position: at,
      volume: 0.8,
    });
    this.sound.play(PlayerSounds.landing(surface), {
      position: at,
      volume: 0.4 + 0.6 * strength,
    });
    if (strength >= PLAYER_SOUNDS.thudFrom) {
      this.sound.play('thud', { position: at, volume: strength });
    }
  }

  public surfaceAt(x: number, y: number, z: number): FootSurface {
    const { world, player } = this;
    if (this.isInHall())
      return this.isInHallWater(y) ? 'water' : 'shrine_stone';
    if (player?.isInBoat) return 'wood';
    if (world.poolWater?.isIn({ x, y, z })) return 'water';
    const floor = this.physics.surfaceUnder(x, y, z);
    if (floor) return floor;
    if (y < WATER.level + PLAYER_SOUNDS.waterMargin) return 'water';
    const snow = world.snowCover;
    if (snow?.enabled && snow.opacity > PLAYER_SOUNDS.snowCover) return 'snow';
    if (Math.hypot(x, z) > TERRAIN.islandRadius - TERRAIN.beachWidth) {
      return 'sand';
    }
    if (world.heightField?.isRockSlope(x, z)) return 'rock';
    const cover = world.forestCover;
    if (!cover) return 'dirt';
    const { season } = world.seasons;
    if (
      season === 'autumn' ||
      cover.sampleDeep(x, z) > PLAYER_SOUNDS.deepGrass ||
      cover.sampleCanopy(x, z) <= PLAYER_SOUNDS.bareCanopy
    ) {
      return 'grass';
    }
    return season === 'rain' ? 'mud' : 'dirt';
  }

  public onRespawn(): void {
    this.sound.play('shimmer', { volume: 0.7 });
    if (this.player) this.lastHearts = this.player.hearts;
  }

  public update(delta: number): void {
    const { player } = this;
    if (!player) return;
    const at = this.here();
    if (!at) return;
    const velocity = player.rigidBody.body.linvel();
    const speed = Math.hypot(velocity.x, velocity.z);

    this.updateEdges(player, at, delta);
    this.updateSteps(player, delta, speed);
    this.updateLoops(player, at, speed, Math.max(0, -velocity.y));
    this.updateHealth(player, delta);
    this.updateIdle(player, delta, speed, at);
  }

  public destroy(): void {
    this.events.destroy();
    for (const sound of this.loops.values()) sound.stop(0);
    this.loops.clear();
  }

  private static landing(surface: FootSurface): SoundName {
    switch (surface) {
      case 'wood':
        return 'land_wood';
      case 'rock':
      case 'dirt':
      case 'sand':
        return 'land_gravel';
      case 'grass':
      case 'mud':
      case 'shrine_stone':
      case 'snow':
      case 'water':
        return 'land';
    }
  }

  private static footstep(surface: FootSurface): SoundName {
    return `footstep_${surface}`;
  }

  private isInHallWater(y: number): boolean {
    const level = this.hallWaterLevel();
    return level !== null && y < level;
  }

  private here(): SoundPosition | null {
    const { player } = this;
    if (!player) return null;
    const { position } = player;
    this.position.x = position.x;
    this.position.y = position.y + 0.1;
    this.position.z = position.z;
    return this.position;
  }

  private updateEdges(player: Player, at: SoundPosition, delta: number): void {
    const { sound } = this;
    if (player.isSwimming && !this.wasSwimming) {
      sound.play('splash_big', { position: at, volume: 0.8 });
    }
    this.wasSwimming = player.isSwimming;
    const isInHallWater = this.isInHallWater(player.position.y);
    if (isInHallWater && !this.wasInHallWater)
      sound.play('splash_big', { position: at, volume: 0.8 });
    this.wasInHallWater = isInHallWater;

    const isHanging = player.clipName === 'hanging';
    if (isHanging && !this.wasHanging)
      sound.play('ledge_grab', { position: at });
    this.wasHanging = isHanging;

    if (player.isSlipping && !this.wasSlipping) {
      sound.play('slip_scuff', { position: at });
      if (this.surfaceAt(at.x, at.y, at.z) === 'rock') {
        sound.play('pebbles_tumble', { position: at, delay: 0.15 });
      }
    }
    this.wasSlipping = player.isSlipping;

    this.sinceSurprised += delta;
    const isThreatened = this.isThreatened();
    if (
      isThreatened &&
      !this.wasThreatened &&
      this.sinceSurprised > PLAYER_SOUNDS.surprisedGap
    ) {
      sound.play('inyo_surprised', { position: at });
      this.sinceSurprised = 0;
    }
    this.wasThreatened = isThreatened;

    if (player.isBowOut && !this.wasBowOut) sound.play('bow_out');
    if (!player.isBowOut && this.wasBowOut) {
      sound.play('quiver', { volume: 0.6 });
      sound.play('cloth', { volume: 0.5 });
    }
    this.wasBowOut = player.isBowOut;
    const isDrawing = player.clipName === 'arrowDraw';
    if (isDrawing && !this.wasDrawing) sound.play('bow_draw');
    this.wasDrawing = isDrawing;

    if (player.isGliding && !this.wasGliding)
      sound.play('deploy', { volume: 0.8 });
    this.wasGliding = player.isGliding;

    if (player.isDowned && !this.wasDowned) {
      sound.play('inyo_death', { position: at });
      sound.play('sting_death', { delay: 0.4 });
    }
    this.wasDowned = player.isDowned;

    if (player.isExhausted && !this.wasExhausted) {
      sound.play('inyo_panting', { position: at });
    }
    if (!player.isExhausted && this.wasExhausted) {
      sound.play('shimmer', { volume: 0.35, pitch: 1.2 });
    }
    this.wasExhausted = player.isExhausted;
  }

  private updateSteps(player: Player, delta: number, speed: number): void {
    const config = PLAYER_SOUNDS;
    const isWalking =
      speed > config.stepMinSpeed &&
      !player.isSwimming &&
      !player.isCarried &&
      !player.isFalling &&
      !player.isGliding &&
      !player.isSlipping;
    const rootY = player.position.y;
    const [base, perSpeed] = config.stepVolume;
    for (const foot of this.feet) {
      const at = foot.bone.getWorldPosition(this.bonePosition);
      const height = at.y - rootY;
      foot.low = Math.min(height, foot.low + config.lowCreep * delta);
      if (height > foot.low + config.footUp) {
        foot.isArmed = true;
        continue;
      }
      if (!foot.isArmed || height >= foot.low + config.footDown) continue;
      foot.isArmed = false;
      if (!isWalking) continue;
      const position = { x: at.x, y: at.y, z: at.z };
      const surface = this.surfaceAt(at.x, at.y, at.z);
      this.sound.play(PlayerSounds.footstep(surface), {
        position,
        volume: Math.min(1, base + speed * perSpeed),
      });
      if (surface === 'wood') this.creak(position);
      this.events.emit('stepped', position);
    }
  }

  private creak(position: SoundPosition): void {
    this.untilCreak--;
    if (this.untilCreak > 0) return;
    const { every, volume } = PLAYER_SOUNDS.creak;
    this.untilCreak = THREE.MathUtils.randInt(every[0], every[1]);
    this.sound.play('creak', { position, volume });
  }

  private updateLoops(
    player: Player,
    at: SoundPosition,
    speed: number,
    fallSpeed: number,
  ): void {
    const config = PLAYER_SOUNDS;
    this.setLoop(
      'swim',
      player.isSwimming && speed > config.swimMin,
      Math.min(1, speed / 3),
      at,
    );
    const isSnowy =
      player.isSlipping && this.surfaceAt(at.x, at.y, at.z) === 'snow';
    this.setLoop('slide_snow', player.isSlipping && isSnowy, 0.8, at);
    this.setLoop('slide_rock', player.isSlipping && !isSnowy, 0.8, at);
    this.setLoop(
      'fall_wind',
      player.isFalling && !player.isGliding && fallSpeed > config.fallWindFrom,
      Math.min(1, (fallSpeed - config.fallWindFrom) / config.fallWindRange),
      at,
    );
    this.setLoop(
      'glide_wind',
      player.isGliding,
      Math.min(1, 0.35 + speed / 25),
      at,
    );
    this.setLoop(
      'glider_flutter',
      player.isGliding,
      Math.min(1, 0.3 + speed / 20),
      at,
    );
    const boatSpeed = Math.abs(this.boatSpeed());
    this.setLoop(
      'boat_hull',
      player.isInBoat,
      0.35 + Math.min(0.4, boatSpeed / 8),
      at,
    );
    this.setLoop(
      'dock_lap',
      player.isInBoat && boatSpeed <= config.boatWheels.from,
      0.8,
      at,
    );
    const { from, volume, pitch } = config.boatWheels;
    const pace = Math.min(1, boatSpeed / BOAT.maxSpeed);
    this.setLoop(
      'boat_wheels',
      player.isInBoat && boatSpeed > from,
      THREE.MathUtils.lerp(volume[0], volume[1], pace),
      at,
    );
    this.loops
      .get('boat_wheels')
      ?.setPitch(
        THREE.MathUtils.lerp(pitch[0], pitch[1], pace),
        config.loopRamp,
      );
  }

  private setLoop(
    name: PlayerLoop,
    isOn: boolean,
    volume: number,
    at: SoundPosition,
  ): void {
    const config = PLAYER_SOUNDS;
    const current = this.loops.get(name);
    if (!isOn) {
      if (!current) return;
      current.stop(config.loopFadeOut);
      this.loops.delete(name);
      return;
    }
    if (!current) {
      this.loops.set(
        name,
        this.sound.loop(name, {
          position: { ...at },
          volume,
          fadeIn: config.loopFadeIn,
        }),
      );
      return;
    }
    current.setPosition({ ...at });
    current.setVolume(volume, config.loopRamp);
  }

  private updateHealth(player: Player, delta: number): void {
    const { hearts } = player;
    if (hearts < this.lastHearts && !player.isDowned) {
      this.sound.play('inyo_hurt', { position: this.here() ?? undefined });
      this.beatsLeft = PLAYER_SOUNDS.heartbeatBeats;
      this.untilBeat = 0;
    }
    this.lastHearts = hearts;
    if (hearts <= 0 || hearts > 1 || this.beatsLeft <= 0) return;
    this.untilBeat -= delta;
    if (this.untilBeat > 0) return;
    this.untilBeat = PLAYER_SOUNDS.heartbeatGap;
    this.beatsLeft--;
    this.sound.play('ui_heartbeat', { volume: 0.7 });
  }

  private updateIdle(
    player: Player,
    delta: number,
    speed: number,
    at: SoundPosition,
  ): void {
    const isIdle = player.clipName === 'idle' && speed < 0.1;
    this.idle = isIdle ? this.idle + delta : 0;
    if (this.idle < PLAYER_SOUNDS.sighAfter) return;
    this.idle = -PLAYER_SOUNDS.sighAfter;
    this.sound.play('inyo_sigh', { position: at, volume: 0.7 });
  }
}
