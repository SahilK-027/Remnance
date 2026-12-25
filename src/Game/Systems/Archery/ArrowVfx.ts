import * as THREE from 'three';
import { ARCHERY } from '../../../Config/archery';
import { BLOOD } from '../../../Config/blood';
import emberFragmentShader from '../../../Shaders/Archery/ember.frag';
import emberVertexShader from '../../../Shaders/Archery/ember.vert';
import particleFragmentShader from '../../../Shaders/Archery/particle.frag';
import particleVertexShader from '../../../Shaders/Archery/particle.vert';
import ringFragmentShader from '../../../Shaders/Archery/ring.frag';
import ringVertexShader from '../../../Shaders/Archery/ring.vert';
import skullFragmentShader from '../../../Shaders/Archery/skull.frag';
import skullVertexShader from '../../../Shaders/Archery/skull.vert';
import sparkleFragmentShader from '../../../Shaders/Archery/sparkle.frag';
import sparkleVertexShader from '../../../Shaders/Archery/sparkle.vert';
import zapFragmentShader from '../../../Shaders/Archery/zap.frag';
import zapVertexShader from '../../../Shaders/Archery/zap.vert';
import type { ArrowKind, ArrowVfxEvents } from '../../../Types/archery';
import EventEmitter from '../../Core/EventEmitter';
import { randomConeDirection } from '../../Utils/random';
import ChainBolts from './ChainBolts';
import ElementBlasts from './ElementBlasts';
import GustSwirls from './GustSwirls';
import ImpactCracks from './ImpactCracks';
import ImpactFlashes from './ImpactFlashes';
import ParticlePool from './ParticlePool';

interface Burst {
  readonly count: number;
  readonly color: number;
  readonly speed: number;
  readonly spread: number; // 0 along the direction, 1 any direction
  readonly life: number;
  readonly size: number;
  readonly gravity: number; // m/s², negative rises
  readonly colorJitter?: number;
  readonly scatter?: number; // how far apart the particles start, along the surface
  readonly delay?: number; // time over which they appear
  readonly wait?: number; // time before the first one shows
}

interface Spray {
  readonly count: number;
  readonly speed: number;
  readonly spread: number;
  readonly life: number;
  readonly size: number;
  readonly scatter?: number;
  readonly delay?: number;
}

interface SprayPool {
  readonly pool: ParticlePool;
  readonly positions: Float32Array;
  readonly velocities: Float32Array;
  readonly births: Float32Array;
  readonly lives: Float32Array;
  readonly sizes: Float32Array;
  readonly seeds: Float32Array | null;
  readonly speedMin: number; // share of the burst speed
  readonly speedRange: number;
}

interface PoisonZone {
  readonly center: THREE.Vector3;
  active: boolean;
  elapsed: number;
  radius: number;
  duration: number;
  fadeIn: number;
  fadeOut: number;
}

interface Ring {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  active: boolean;
  elapsed: number;
  duration: number;
  size: number;
}

export default class ArrowVfx {
  private static readonly COLOR_JITTER = 0.15;
  private static readonly WOUND_GRAVITY = 2.5;
  private static readonly RING_LIFT = 0.02;
  private static readonly RING_START_SCALE = 0.2;
  private static readonly DUST_SPREAD = 0.85;
  private static readonly DUST_GRAVITY = 6;
  private static readonly BUBBLE_SPREAD = 0.5;
  private static readonly BUBBLE_GRAVITY = -1.2; // m/s², bubbles speed up as they rise
  private static readonly SPLASH_SPREAD = 0.45;
  private static readonly CROWN_SPREAD = 0.2;
  private static readonly CROWN_SHARE = 0.4;
  private static readonly CROWN_SPEED = 1.5;
  private static readonly CROWN_LIFE = 0.7;
  private static readonly CROWN_SIZE = 0.7;
  private static readonly WATER_GRAVITY = 9.8;
  private static readonly SMOKE_COLOR = 0x5a5450;
  private static readonly FIRE_RING_COLOR = 0xff5a12;
  private static readonly LIGHTNING_RING_COLOR = 0x3fc8ff;
  private static readonly POISON_FADE_IN = 0.15;
  private static readonly POISON_FADE_OUT = 0.3;
  private static readonly MAX_POISON_ZONES = 4; // matches MAX_POISON_ZONES in the fog shader
  private static readonly SCRAP_COLOR = 0x2b2026; // fur and wing leather knocked off a body in the air
  private static readonly GUST_COLOR = 0xeef6f8;
  private static readonly GUST_INNER_COLOR = 0xcfeaf3;
  private static readonly GUST_RING_COLOR = 0xf2f7fa;
  private static readonly GUST_SIDE_RING_COLOR = 0xbfe6f2;
  private static readonly AIR_FIRE_RING_COLOR = 0xff6a1a;
  private static readonly SKULL_MIN_SCALE = 0.8; // smaller bursts in the air show no skulls
  private static readonly BOLT_DURATION = 0.24;
  private static readonly BOLT_WIDTH = 0.08;
  private static readonly CLOUD_PUFFS = 7;
  private static readonly FLASH_SIZE = 0.9;
  private static readonly FLAME_PUFF_COLOR = 0xff6a0c; // smoke of a fire blast, orange first and dark after
  private static readonly HOT_SMOKE_COLOR = 0xb0401a;
  private static readonly BLAST_SMOKE_COLOR = 0x3d3632;
  private static readonly PUFF_LIFT = 0.5; // off the surface, so the ground does not cut the smoke
  private static readonly SPLAT_SIZE = 0.75;
  private static readonly BLAST_SIZE = 0.58; // it grows by 0.3 as it ends, so its widest matches SPLAT_SIZE
  private static readonly SPLAT_DURATION = 0.9;
  private static readonly ARC_COUNT = 5; // bolts that leap out of a lightning hit
  private static readonly AIR_ARC_COUNT = 2; // up and down each, off a body hit in the air
  private static readonly ARC_REACH = 0.85;
  private static readonly ARC_DURATION = 0.32;
  private static readonly ARC_WIDTH = 0.045;
  private static readonly UP = new THREE.Vector3(0, 1, 0);
  private static readonly DOWN = new THREE.Vector3(0, -1, 0);
  private static readonly PLANE_NORMAL = new THREE.Vector3(0, 0, 1);

  private readonly root: THREE.Group;
  private readonly particles: ParticlePool;
  private readonly positions: Float32Array;
  private readonly velocities: Float32Array;
  private readonly colors: Float32Array;
  private readonly births: Float32Array;
  private readonly lives: Float32Array;
  private readonly sizes: Float32Array;
  private readonly gravities: Float32Array;
  private readonly ringGeometry: THREE.PlaneGeometry;
  private readonly rings: Ring[];
  private readonly sprays: readonly SprayPool[];
  private readonly embers: SprayPool;
  private readonly jets: SprayPool; // poison liquid
  private readonly sparkles: SprayPool;
  private readonly zaps: SprayPool; // off bats that fall to a lightning arrow
  private readonly skulls: SprayPool;
  private readonly blasts: ElementBlasts;
  private readonly splats: ElementBlasts;
  private readonly flashes: ImpactFlashes;
  private readonly bolts: ChainBolts;
  private readonly gusts: GustSwirls;
  private readonly cracks: ImpactCracks;
  private readonly poisonZones: PoisonZone[];
  private readonly wakePoint: THREE.Vector3;
  private readonly color: THREE.Color;
  private readonly direction: THREE.Vector3;
  private readonly cone: THREE.Vector3;
  private readonly quaternion: THREE.Quaternion;
  private readonly side: THREE.Vector3;
  private readonly cloudPoint: THREE.Vector3;
  private readonly arcEnd: THREE.Vector3;
  private readonly scattered: THREE.Vector3;
  private time: number;

  public readonly events: EventEmitter<ArrowVfxEvents>;

  public constructor(scene: THREE.Scene, skullTexture: THREE.Texture) {
    this.events = new EventEmitter();
    this.root = new THREE.Group();
    this.root.name = 'ArrowVfx';
    scene.add(this.root);
    this.particles = new ParticlePool(
      this.root,
      ARCHERY.vfx.maxParticles,
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uPointScale: { value: 300 } },
        vertexShader: particleVertexShader,
        fragmentShader: particleFragmentShader,
        transparent: true,
        depthWrite: false,
      }),
      { aColor: 3, aGravity: 1 },
    );
    this.positions = this.particles.array('position');
    this.velocities = this.particles.array('aVelocity');
    this.colors = this.particles.array('aColor');
    this.births = this.particles.array('aBirth');
    this.lives = this.particles.array('aLife');
    this.sizes = this.particles.array('aSize');
    this.gravities = this.particles.array('aGravity');
    this.ringGeometry = new THREE.PlaneGeometry(1, 1);
    this.rings = [];
    this.color = new THREE.Color();
    this.direction = new THREE.Vector3();
    this.cone = new THREE.Vector3();
    this.quaternion = new THREE.Quaternion();
    this.side = new THREE.Vector3();
    this.cloudPoint = new THREE.Vector3();
    this.arcEnd = new THREE.Vector3();
    this.scattered = new THREE.Vector3();
    this.time = 0;
    this.wakePoint = new THREE.Vector3();

    this.setRings();
    const config = ARCHERY.vfx;
    this.embers = this.createStreaks(0xfff3a8, 0xffa040, 0xff5a12);
    this.jets = this.createStreaks(0xeaffc4, 0x7dff5a, 0x1fae45);
    this.sparkles = this.createSprayPool(
      config.maxSparkles,
      ArrowVfx.additiveMaterial(sparkleVertexShader, sparkleFragmentShader, {
        uColor: { value: new THREE.Color(config.sparkleColor) },
      }),
      true,
      1,
      0,
    );
    this.zaps = this.createSprayPool(
      config.maxZaps,
      ArrowVfx.additiveMaterial(zapVertexShader, zapFragmentShader, {
        uColor: { value: new THREE.Color(config.boltColor) },
      }),
      true,
      0.4,
      0.9,
    );
    this.skulls = this.createSprayPool(
      config.maxSkulls,
      ArrowVfx.additiveMaterial(skullVertexShader, skullFragmentShader, {
        uMap: { value: skullTexture },
        uColor: { value: new THREE.Color(config.poisonColor) },
        uCoreColor: { value: new THREE.Color(config.poisonCoreColor) },
      }),
      true,
      1,
      0,
      999,
    );
    this.sprays = [
      this.embers,
      this.jets,
      this.sparkles,
      this.zaps,
      this.skulls,
    ];
    this.blasts = new ElementBlasts(
      this.root,
      config.blastPoolSize,
      ARCHERY.blasts.fire,
    );
    this.flashes = new ImpactFlashes(
      this.root,
      config.flashPoolSize,
      config.boltColor,
    );
    this.splats = new ElementBlasts(
      this.root,
      config.blastPoolSize,
      ARCHERY.blasts.poison,
    );
    this.bolts = new ChainBolts(
      this.root,
      config.boltPoolSize,
      config.boltColor,
    );
    this.gusts = new GustSwirls(this.root, config.gustPoolSize);
    this.cracks = new ImpactCracks(this.root, config.crackPoolSize);
    this.poisonZones = Array.from(
      { length: ArrowVfx.MAX_POISON_ZONES },
      () => ({
        center: new THREE.Vector3(),
        active: false,
        elapsed: 0,
        radius: 0,
        duration: 1,
        fadeIn: 1,
        fadeOut: 1,
      }),
    );
  }

  public shedWake(
    kind: ArrowKind,
    start: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    carry: number,
  ): number {
    const rates = ARCHERY.wakes[kind];
    const total =
      rates.sparkles + rates.embers + rates.smoke + rates.drips + rates.fumes;
    if (total <= 0) return 0;
    let owed = carry + length * total;
    while (owed >= 1) {
      owed -= 1;
      const point = this.wakePoint
        .copy(start)
        .addScaledVector(direction, Math.random() * length);
      let roll = Math.random() * total;
      if ((roll -= rates.sparkles) < 0) this.emitSparkle(point, direction);
      else if ((roll -= rates.embers) < 0) this.emitEmber(point, direction);
      else if ((roll -= rates.smoke) < 0) this.emitSmoke(point);
      else if (roll < rates.drips) this.emitDrip(point, direction);
      else this.emitFume(point);
    }
    return owed;
  }

  public writePoisonZones(
    centers: readonly THREE.Vector4[],
    strengths: Float32Array,
  ): number {
    const config = ARCHERY.vfx;
    let count = 0;
    for (const zone of this.poisonZones) {
      if (!zone.active) continue;
      const center = centers[count];
      if (!center) break;
      const progress = zone.elapsed / zone.duration;
      center.set(zone.center.x, zone.center.y, zone.center.z, zone.radius);
      strengths[count] =
        config.poisonTintStrength *
        Math.min(1, progress / zone.fadeIn) *
        Math.min(1, (1 - progress) / zone.fadeOut);
      count++;
    }
    return count;
  }

  public spawnImpact(
    point: THREE.Vector3,
    normal: THREE.Vector3,
    underwater: boolean,
    kind: ArrowKind,
  ): void {
    const config = ARCHERY.vfx;
    if (underwater) {
      this.burst(point, ArrowVfx.UP, {
        count: config.bubbleCount,
        color: config.bubbleColor,
        speed: config.bubbleSpeed,
        spread: ArrowVfx.BUBBLE_SPREAD,
        life: config.bubbleLife,
        size: config.bubbleSize,
        gravity: ArrowVfx.BUBBLE_GRAVITY,
      });
      return;
    }

    const direction = this.direction.copy(normal).normalize();
    this.burst(point, direction, {
      count: config.impactCount,
      color: config.impactColor,
      speed: config.impactSpeed,
      spread: ArrowVfx.DUST_SPREAD,
      life: config.impactLife,
      size: config.impactSize,
      gravity: ArrowVfx.DUST_GRAVITY,
    });
    if (kind !== 'basic') this.kindImpact(point, direction, kind);
    else {
      this.ring(
        point,
        direction,
        config.impactRingColor,
        config.impactRingDuration * 0.8,
        config.impactRingSize * 0.8,
        config.impactRingOpacity * 0.5,
      );
    }
  }

  public spawnBodyImpact(
    point: THREE.Vector3,
    kind: Exclude<ArrowKind, 'basic'>,
  ): void {
    this.kindImpact(point, ArrowVfx.UP, kind);
  }

  public spawnSplash(point: THREE.Vector3): void {
    const config = ARCHERY.vfx;
    this.burst(point, ArrowVfx.UP, {
      count: config.splashCount,
      color: config.splashColor,
      speed: config.splashSpeed,
      spread: ArrowVfx.SPLASH_SPREAD,
      life: config.splashLife,
      size: config.splashSize,
      gravity: ArrowVfx.WATER_GRAVITY,
    });
    this.burst(point, ArrowVfx.UP, {
      count: Math.ceil(config.splashCount * ArrowVfx.CROWN_SHARE),
      color: 0xffffff,
      speed: config.splashSpeed * ArrowVfx.CROWN_SPEED,
      spread: ArrowVfx.CROWN_SPREAD,
      life: config.splashLife * ArrowVfx.CROWN_LIFE,
      size: config.splashSize * ArrowVfx.CROWN_SIZE,
      gravity: ArrowVfx.WATER_GRAVITY,
    });
    this.ring(
      point,
      ArrowVfx.UP,
      config.splashRingColor,
      config.splashRingDuration,
      config.splashRingSize,
      config.splashRingOpacity,
    );
  }

  public spawnWound(
    point: THREE.Vector3,
    inWater: boolean,
    sparkle: boolean,
  ): void {
    const wound = BLOOD.wound;
    if (inWater) {
      this.burst(point, this.direction.set(0, 0.3, 0), {
        count: wound.count,
        color: wound.color,
        speed: wound.speed,
        spread: 1,
        life: wound.life,
        size: wound.size,
        gravity: 0,
      });
      return;
    }
    if (!sparkle) return;
    this.burst(point, this.direction.set(0, 0.6, 0), {
      count: wound.count,
      color: wound.color,
      speed: wound.speed * 1.6,
      spread: 1,
      life: wound.life * 0.8,
      size: wound.size * 0.7,
      gravity: ArrowVfx.WOUND_GRAVITY,
    });
  }

  public spawnBurstInAir(
    point: THREE.Vector3,
    kind: ArrowKind,
    scale: number,
  ): void {
    if (kind !== 'basic') this.events.emit('burst', { point, kind });
    const config = ARCHERY.vfx;
    const up = ArrowVfx.UP;
    const size = Math.max(0.3, scale);
    const count = (base: number): number =>
      Math.max(2, Math.round(base * size));
    const angle = Math.random() * Math.PI;
    const side = this.side.set(Math.cos(angle), 0, Math.sin(angle));
    this.burst(point, up, {
      count: count(7),
      color: ArrowVfx.SCRAP_COLOR,
      speed: 2.6 * size,
      spread: 1,
      life: 0.8,
      size: 0.13,
      gravity: 8,
      colorJitter: 0.2,
    });
    switch (kind) {
      case 'fire':
        this.fireBurstInAir(point, size, count);
        return;
      case 'lightning':
        this.lightningBurstInAir(point, side, size);
        return;
      case 'poison':
        this.poisonBurstInAir(point, size, count);
        return;
      case 'basic':
        break;
    }
    this.gusts.spawn(point, 2.4 * size, 0.45, 0.85, ArrowVfx.GUST_COLOR);
    this.gusts.spawn(point, 1.5 * size, 0.32, 0.6, ArrowVfx.GUST_INNER_COLOR);
    this.burst(point, up, {
      count: count(18),
      color: ArrowVfx.GUST_COLOR,
      speed: 4.2 * size,
      spread: 1,
      life: 0.5,
      size: 0.3 * size,
      gravity: -0.5,
      colorJitter: 0.08,
    });
    this.emitSparkles(point, up, count(10));
    this.ring(
      point,
      up,
      ArrowVfx.GUST_RING_COLOR,
      config.impactRingDuration * 1.1,
      config.impactRingSize * 1.5 * size,
      0.6,
    );
    this.ring(
      point,
      side,
      ArrowVfx.GUST_SIDE_RING_COLOR,
      config.impactRingDuration * 1.4,
      config.impactRingSize * 1.1 * size,
      0.4,
    );
  }

  public spawnChainBolt(start: THREE.Vector3, end: THREE.Vector3): void {
    this.bolts.spawn(start, end, ArrowVfx.BOLT_DURATION, ArrowVfx.BOLT_WIDTH);
  }

  public spawnPoisonCloud(center: THREE.Vector3, radius: number): void {
    const config = ARCHERY.vfx;
    const up = ArrowVfx.UP;
    for (let i = 0; i < ArrowVfx.CLOUD_PUFFS; i++) {
      const point = this.cloudPoint
        .set(
          Math.random() * 2 - 1,
          (Math.random() * 2 - 1) * 0.6,
          Math.random() * 2 - 1,
        )
        .multiplyScalar(radius * 0.8)
        .add(center);
      this.burst(point, up, {
        count: 5,
        color: config.poisonFumeColor,
        speed: 0.7,
        spread: 1,
        life: 1.9,
        size: 1,
        gravity: -0.35,
        colorJitter: 0.3,
      });
    }
    this.burst(center, up, {
      count: 26,
      color: config.poisonColor,
      speed: radius * 2.6,
      spread: 1,
      life: 0.6,
      size: 0.24,
      gravity: 5,
      colorJitter: 0.2,
    });
    const angle = Math.random() * Math.PI;
    const side = this.side.set(Math.cos(angle), 0, Math.sin(angle));
    this.ring(center, up, config.poisonColor, 0.5, radius * 2.6, 0.6);
    this.ring(center, side, config.poisonFumeColor, 0.65, radius * 2, 0.45);
    this.skullBurst(center, 3, 0.7);
    this.tintZone(center, radius + 2, 2.4, 0.08, 0.5);
  }

  public emitFumes(point: THREE.Vector3, count: number): void {
    for (let i = 0; i < count; i++) this.emitFume(point);
  }

  public emitZaps(
    point: THREE.Vector3,
    direction: THREE.Vector3,
    count: number,
  ): void {
    for (let i = 0; i < count; i++) this.emitZap(point, direction);
  }

  public emitSparkles(
    point: THREE.Vector3,
    direction: THREE.Vector3,
    count: number,
  ): void {
    for (let i = 0; i < count; i++) this.emitSparkle(point, direction);
  }

  public clear(): void {
    this.particles.clear();
    for (const spray of this.sprays) {
      spray.pool.clear();
    }
    this.blasts.clear();
    this.splats.clear();
    this.flashes.clear();
    this.bolts.clear();
    this.gusts.clear();
    this.cracks.clear();
    for (const zone of this.poisonZones) zone.active = false;
    for (const ring of this.rings) {
      ring.active = false;
      ring.mesh.visible = false;
    }
  }

  public update(delta: number): void {
    this.time += delta;
    this.particles.setTime(this.time);
    for (const spray of this.sprays) spray.pool.setTime(this.time);
    this.blasts.update(delta);
    this.splats.update(delta);
    this.flashes.update(delta);
    this.bolts.update(delta);
    this.gusts.update(delta);
    this.cracks.update(delta);
    for (const zone of this.poisonZones) {
      if (!zone.active) continue;
      zone.elapsed += delta;
      if (zone.elapsed >= zone.duration) zone.active = false;
    }

    for (const ring of this.rings) {
      if (!ring.active) continue;
      ring.elapsed += delta;
      const progress = ring.elapsed / ring.duration;
      if (progress >= 1) {
        ring.active = false;
        ring.mesh.visible = false;
        continue;
      }
      const uniform = ring.mesh.material.uniforms.uProgress;
      if (uniform) uniform.value = progress;
      const eased = 1 - (1 - progress) * (1 - progress);
      ring.mesh.scale.setScalar(
        ring.size *
          (ArrowVfx.RING_START_SCALE + (1 - ArrowVfx.RING_START_SCALE) * eased),
      );
    }
  }

  public destroy(): void {
    this.events.destroy();
    this.particles.destroy();
    for (const spray of this.sprays) {
      spray.pool.destroy();
    }
    this.blasts.destroy();
    this.splats.destroy();
    this.flashes.destroy();
    this.bolts.destroy();
    this.gusts.destroy();
    this.cracks.destroy();
    for (const ring of this.rings) ring.mesh.material.dispose();
    this.ringGeometry.dispose();
    this.root.removeFromParent();
  }

  private kindImpact(
    point: THREE.Vector3,
    direction: THREE.Vector3,
    kind: Exclude<ArrowKind, 'basic'>,
  ): void {
    this.events.emit('burst', { point, kind });
    if (kind === 'fire') this.fireImpact(point, direction);
    else if (kind === 'lightning') this.lightningImpact(point, direction);
    else this.poisonImpact(point, direction);
  }

  private fireImpact(point: THREE.Vector3, normal: THREE.Vector3): void {
    const config = ARCHERY.vfx;
    this.blasts.spawn(point, normal, ArrowVfx.BLAST_SIZE);
    this.spray(this.embers, point, normal, {
      count: config.emberCount * 2,
      speed: config.emberSpeed * 1.1,
      spread: 0.95,
      life: config.emberLife,
      size: config.emberSize,
    });
    this.spray(this.embers, point, normal, {
      count: config.emberCount * 2,
      speed: config.emberSpeed * 0.6,
      spread: 0.7,
      life: config.emberLife * 1.5,
      size: config.emberSize * 1.2,
      scatter: 0.4,
      delay: 0.2,
    });
    const puff = this.puffPoint(point, normal);
    this.burst(puff, ArrowVfx.UP, {
      count: 14,
      color: ArrowVfx.FLAME_PUFF_COLOR,
      speed: 1.6,
      spread: 1,
      life: 0.5,
      size: 1.8,
      gravity: -1,
      colorJitter: 0.2,
      scatter: 0.5,
      delay: 0.1,
    });
    this.burst(puff, ArrowVfx.UP, {
      count: 12,
      color: ArrowVfx.HOT_SMOKE_COLOR,
      speed: 1.2,
      spread: 0.9,
      life: 0.9,
      size: 2,
      gravity: -0.8,
      colorJitter: 0.25,
      scatter: 0.4,
      wait: 0.3,
      delay: 0.2,
    });
    this.burst(puff, ArrowVfx.UP, {
      count: 18,
      color: ArrowVfx.BLAST_SMOKE_COLOR,
      speed: 0.9,
      spread: 0.85,
      life: 2,
      size: 2.8,
      gravity: -0.7,
      colorJitter: 0.25,
      scatter: 0.5,
      wait: 0.45,
      delay: 0.4,
    });
    this.ring(
      point,
      normal,
      ArrowVfx.FIRE_RING_COLOR,
      config.impactRingDuration * 1.4,
      config.impactRingSize * 4,
      0.55,
    );
  }

  private lightningImpact(point: THREE.Vector3, normal: THREE.Vector3): void {
    const config = ARCHERY.vfx;
    this.cracks.spawn(point, normal);
    this.leapArcs(point, normal, ArrowVfx.ARC_COUNT, 1);
    this.flashes.spawn(point, normal, ArrowVfx.FLASH_SIZE);
    this.ring(
      point,
      normal,
      0xffffff,
      config.impactRingDuration * 0.8,
      config.impactRingSize * 0.8,
      0.9,
    );
    this.ring(
      point,
      normal,
      ArrowVfx.LIGHTNING_RING_COLOR,
      config.impactRingDuration * 1.8,
      config.impactRingSize * 1.3,
      0.45,
    );
  }

  private leapArcs(
    point: THREE.Vector3,
    normal: THREE.Vector3,
    count: number,
    size: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const reach = ArrowVfx.ARC_REACH * size * (0.6 + Math.random() * 0.6);
      const end = randomConeDirection(normal, 1, this.arcEnd);
      const height = end.dot(normal);
      end
        .addScaledVector(normal, Math.abs(height) * 0.6 - height)
        .multiplyScalar(reach)
        .add(point);
      this.bolts.spawn(
        point,
        end,
        ArrowVfx.ARC_DURATION * (0.7 + Math.random() * 0.6),
        ArrowVfx.ARC_WIDTH,
        true,
      );
    }
  }

  private fireBurstInAir(
    point: THREE.Vector3,
    size: number,
    count: (base: number) => number,
  ): void {
    const config = ARCHERY.vfx;
    this.blasts.spawnInAir(point, ArrowVfx.BLAST_SIZE * size, 0.9 + 0.1 * size);
    this.spray(this.embers, point, ArrowVfx.UP, {
      count: count(config.emberCount * 2.5),
      speed: config.emberSpeed * 2.4 * size,
      spread: 1,
      life: config.emberLife * 0.8,
      size: config.emberSize,
    });
    this.ring(
      point,
      ArrowVfx.UP,
      ArrowVfx.AIR_FIRE_RING_COLOR,
      config.impactRingDuration,
      config.impactRingSize * 1.6 * size,
      0.7,
    );
  }

  private lightningBurstInAir(
    point: THREE.Vector3,
    side: THREE.Vector3,
    size: number,
  ): void {
    const config = ARCHERY.vfx;
    this.flashes.spawn(point, side, ArrowVfx.FLASH_SIZE * size);
    this.leapArcs(point, ArrowVfx.UP, ArrowVfx.AIR_ARC_COUNT, size);
    this.leapArcs(point, ArrowVfx.DOWN, ArrowVfx.AIR_ARC_COUNT, size);
    this.ring(
      point,
      ArrowVfx.UP,
      0xffffff,
      config.impactRingDuration * 0.6,
      config.impactRingSize * 0.9 * size,
      0.95,
    );
    this.ring(
      point,
      side,
      ArrowVfx.LIGHTNING_RING_COLOR,
      config.impactRingDuration * 1.4,
      config.impactRingSize * 1.5 * size,
      0.5,
    );
  }

  private poisonBurstInAir(
    point: THREE.Vector3,
    size: number,
    count: (base: number) => number,
  ): void {
    const config = ARCHERY.vfx;
    this.burst(point, ArrowVfx.UP, {
      count: count(config.poisonSplatCount),
      color: config.poisonColor,
      speed: 2.6 * size,
      spread: 1,
      life: 0.7,
      size: 0.26,
      gravity: 7,
      colorJitter: 0.2,
    });
    this.splats.spawnInAir(
      point,
      ArrowVfx.SPLAT_SIZE * size,
      ArrowVfx.SPLAT_DURATION,
    );
    this.ring(
      point,
      ArrowVfx.UP,
      config.poisonColor,
      config.impactRingDuration * 1.2,
      config.impactRingSize * 1.4 * size,
      0.55,
    );
    if (size >= ArrowVfx.SKULL_MIN_SCALE) this.skullBurst(point, 2, 0.4);
  }

  private poisonImpact(point: THREE.Vector3, normal: THREE.Vector3): void {
    const config = ARCHERY.vfx;
    const puff = this.puffPoint(point, normal);
    this.splats.spawn(
      point,
      normal,
      ArrowVfx.SPLAT_SIZE,
      ArrowVfx.SPLAT_DURATION,
    );
    this.spray(this.jets, point, normal, {
      count: 30,
      speed: 3.6,
      spread: 0.75,
      life: 0.55,
      size: 0.6,
    });
    this.burst(point, normal, {
      count: config.poisonSplatCount * 1.5,
      color: config.poisonColor,
      speed: 2.6,
      spread: 0.7,
      life: 0.5,
      size: 0.36,
      gravity: 9,
      colorJitter: 0.25,
    });
    this.burst(puff, normal, {
      count: config.poisonFumeCount,
      color: config.poisonFumeColor,
      speed: 0.9,
      spread: 1,
      life: 2,
      size: 2.9,
      gravity: -0.15,
      colorJitter: 0.35,
      scatter: 0.8,
      delay: 0.5,
    });
    this.burst(puff, normal, {
      count: config.poisonFumeCount,
      color: config.poisonColor,
      speed: 1.2,
      spread: 1,
      life: 1.4,
      size: 2,
      gravity: -0.3,
      colorJitter: 0.3,
      scatter: 0.5,
      delay: 0.3,
    });
    this.burst(point, normal, {
      count: config.poisonSplatCount,
      color: config.poisonCoreColor,
      speed: 0.5,
      spread: 0.4,
      life: 0.9,
      size: 0.24,
      gravity: -0.8,
      scatter: 1,
      delay: 1.8,
    });
    this.tintZone(
      point,
      config.poisonTintRadius,
      config.poisonPoolDuration,
      ArrowVfx.POISON_FADE_IN,
      ArrowVfx.POISON_FADE_OUT,
    );
    this.skullBurst(
      point,
      config.poisonSkullCount,
      config.poisonPoolDuration - config.poisonSkullLife,
    );
  }

  private tintZone(
    point: THREE.Vector3,
    radius: number,
    duration: number,
    fadeIn: number,
    fadeOut: number,
  ): void {
    let zone = this.poisonZones.find((candidate) => !candidate.active);
    zone ??= this.poisonZones.reduce((oldest, candidate) =>
      candidate.elapsed / candidate.duration > oldest.elapsed / oldest.duration
        ? candidate
        : oldest,
    );
    zone.center.copy(point);
    zone.elapsed = 0;
    zone.radius = radius;
    zone.duration = duration;
    zone.fadeIn = fadeIn;
    zone.fadeOut = fadeOut;
    zone.active = true;
  }

  private startPoint(
    point: THREE.Vector3,
    normal: THREE.Vector3,
    scatter = 0,
  ): THREE.Vector3 {
    const start = this.scattered;
    if (scatter === 0) return start.copy(point);
    start.set(
      Math.random() * 2 - 1,
      Math.random() * 2 - 1,
      Math.random() * 2 - 1,
    );
    return start
      .addScaledVector(normal, -start.dot(normal))
      .multiplyScalar(scatter)
      .add(point);
  }

  private puffPoint(
    point: THREE.Vector3,
    normal: THREE.Vector3,
  ): THREE.Vector3 {
    return this.cloudPoint
      .copy(point)
      .addScaledVector(normal, ArrowVfx.PUFF_LIFT);
  }

  private skullBurst(
    point: THREE.Vector3,
    count: number,
    stagger: number,
  ): void {
    const config = ARCHERY.vfx;
    const { positions, velocities, births, lives, sizes, seeds, pool } =
      this.skulls;
    for (let i = 0; i < count; i++) {
      const index = pool.next();
      const offset = index * 3;
      positions[offset] = point.x + (Math.random() * 2 - 1) * 0.25;
      positions[offset + 1] = point.y + 0.15;
      positions[offset + 2] = point.z + (Math.random() * 2 - 1) * 0.25;
      velocities[offset] = (Math.random() * 2 - 1) * 0.15;
      velocities[offset + 1] =
        config.poisonSkullRise * (0.75 + Math.random() * 0.5);
      velocities[offset + 2] = (Math.random() * 2 - 1) * 0.15;
      births[index] = this.time + (i / count) * stagger + Math.random() * 0.2;
      lives[index] = config.poisonSkullLife * (0.75 + Math.random() * 0.5);
      sizes[index] = config.poisonSkullSize * (0.7 + Math.random() * 0.6);
      if (seeds) seeds[index] = Math.random();
    }
    pool.flush();
  }

  private emitSparkle(point: THREE.Vector3, direction: THREE.Vector3): void {
    const config = ARCHERY.vfx;
    const { positions, velocities, births, lives, sizes, seeds, pool } =
      this.sparkles;
    const index = pool.next();
    const offset = index * 3;
    const scatter = config.sparkleScatter;
    const drift = config.sparkleDrift;
    positions[offset] = point.x + (Math.random() * 2 - 1) * scatter;
    positions[offset + 1] = point.y + (Math.random() * 2 - 1) * scatter;
    positions[offset + 2] = point.z + (Math.random() * 2 - 1) * scatter;
    velocities[offset] =
      (Math.random() * 2 - 1) * drift - direction.x * drift * 0.5;
    velocities[offset + 1] =
      (Math.random() * 2 - 1) * drift - direction.y * drift * 0.5;
    velocities[offset + 2] =
      (Math.random() * 2 - 1) * drift - direction.z * drift * 0.5;
    births[index] = this.time;
    lives[index] = config.sparkleLife * (0.6 + Math.random() * 0.8);
    sizes[index] = config.sparkleSize * (0.5 + Math.random());
    if (seeds) seeds[index] = Math.random();
    pool.flush();
  }

  private emitZap(point: THREE.Vector3, direction: THREE.Vector3): void {
    this.direction.set(
      -direction.x * 0.3 + (Math.random() * 2 - 1),
      (Math.random() * 2 - 1) * 0.8,
      -direction.z * 0.3 + (Math.random() * 2 - 1),
    );
    this.spray(this.zaps, point, this.direction, {
      count: 1,
      speed: 0.9,
      spread: 0.9,
      life: 0.35,
      size: 0.5,
    });
  }

  private emitEmber(point: THREE.Vector3, direction: THREE.Vector3): void {
    this.direction.set(
      -direction.x * 0.4 + (Math.random() * 2 - 1) * 0.6,
      0.35 + Math.random() * 0.4,
      -direction.z * 0.4 + (Math.random() * 2 - 1) * 0.6,
    );
    this.spray(this.embers, point, this.direction, {
      count: 1,
      speed: 1.4,
      spread: 0.8,
      life: 0.65,
      size: 0.3,
    });
  }

  private emitSmoke(point: THREE.Vector3): void {
    this.burst(point, ArrowVfx.UP, {
      count: 1,
      color: ArrowVfx.SMOKE_COLOR,
      speed: 0.5,
      spread: 0.9,
      life: 1,
      size: 0.5,
      gravity: -0.6,
      colorJitter: 0.25,
    });
  }

  private emitDrip(point: THREE.Vector3, direction: THREE.Vector3): void {
    this.direction.set(
      -direction.x * 0.3 + (Math.random() * 2 - 1) * 0.4,
      -0.4 - Math.random() * 0.4,
      -direction.z * 0.3 + (Math.random() * 2 - 1) * 0.4,
    );
    this.burst(point, this.direction, {
      count: 1,
      color: ARCHERY.vfx.poisonColor,
      speed: 1,
      spread: 0.5,
      life: 0.6,
      size: 0.22,
      gravity: 5,
      colorJitter: 0.2,
    });
  }

  private emitFume(point: THREE.Vector3): void {
    this.burst(point, ArrowVfx.UP, {
      count: 1,
      color: ARCHERY.vfx.poisonFumeColor,
      speed: 0.45,
      spread: 0.9,
      life: 1.1,
      size: 0.5,
      gravity: -0.5,
      colorJitter: 0.3,
    });
  }

  private spray(
    target: SprayPool,
    point: THREE.Vector3,
    direction: THREE.Vector3,
    spray: Spray,
  ): void {
    const { positions, velocities, births, lives, sizes, seeds, pool } = target;
    for (let i = 0; i < spray.count; i++) {
      const index = pool.next();
      const offset = index * 3;
      this.startPoint(point, direction, spray.scatter).toArray(
        positions,
        offset,
      );
      const cone = randomConeDirection(direction, spray.spread, this.cone);
      const speed =
        spray.speed * (target.speedMin + Math.random() * target.speedRange);
      velocities[offset] = cone.x * speed;
      velocities[offset + 1] = cone.y * speed;
      velocities[offset + 2] = cone.z * speed;
      births[index] = this.time + Math.random() * (spray.delay ?? 0);
      lives[index] = spray.life * (0.6 + Math.random() * 0.8);
      sizes[index] = spray.size * (0.6 + Math.random() * 0.8);
      if (seeds) seeds[index] = Math.random();
    }
    pool.flush();
  }

  private createStreaks(hot: number, mid: number, cool: number): SprayPool {
    const { maxEmbers, emberGravity } = ARCHERY.vfx;
    return this.createSprayPool(
      maxEmbers,
      ArrowVfx.additiveMaterial(emberVertexShader, emberFragmentShader, {
        uGravity: { value: emberGravity },
        uHot: { value: new THREE.Color(hot) },
        uMid: { value: new THREE.Color(mid) },
        uCool: { value: new THREE.Color(cool) },
      }),
      false,
      0.35,
      0.9,
    );
  }

  private createSprayPool(
    max: number,
    material: THREE.ShaderMaterial,
    seeded: boolean,
    speedMin: number,
    speedRange: number,
    renderOrder?: number,
  ): SprayPool {
    const pool = new ParticlePool(
      this.root,
      max,
      material,
      seeded ? { aSeed: 1 } : {},
      renderOrder,
    );
    return {
      pool,
      positions: pool.array('position'),
      velocities: pool.array('aVelocity'),
      births: pool.array('aBirth'),
      lives: pool.array('aLife'),
      sizes: pool.array('aSize'),
      seeds: seeded ? pool.array('aSeed') : null,
      speedMin,
      speedRange,
    };
  }

  private static additiveMaterial(
    vertexShader: string,
    fragmentShader: string,
    uniforms: Record<string, THREE.IUniform>,
  ): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPointScale: { value: 300 },
        ...uniforms,
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }

  private setRings(): void {
    for (let i = 0; i < ARCHERY.vfx.ringPoolSize; i++) {
      const mesh = new THREE.Mesh(
        this.ringGeometry,
        new THREE.ShaderMaterial({
          uniforms: {
            uProgress: { value: 1 },
            uColor: { value: new THREE.Color(0xffffff) },
            uOpacity: { value: 1 },
          },
          vertexShader: ringVertexShader,
          fragmentShader: ringFragmentShader,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      mesh.visible = false;
      mesh.renderOrder = 998;
      this.root.add(mesh);
      this.rings.push({
        mesh,
        active: false,
        elapsed: 0,
        duration: 1,
        size: 1,
      });
    }
  }

  private burst(
    point: THREE.Vector3,
    direction: THREE.Vector3,
    burst: Burst,
  ): void {
    const color = this.color.set(burst.color);
    for (let i = 0; i < burst.count; i++) {
      const index = this.particles.next();
      const offset = index * 3;
      this.startPoint(point, direction, burst.scatter).toArray(
        this.positions,
        offset,
      );

      const cone = randomConeDirection(direction, burst.spread, this.cone);
      const speed = burst.speed * (0.5 + Math.random() * 0.7);
      this.velocities[offset] = cone.x * speed;
      this.velocities[offset + 1] = cone.y * speed;
      this.velocities[offset + 2] = cone.z * speed;

      const jitter =
        1 +
        (Math.random() * 2 - 1) * (burst.colorJitter ?? ArrowVfx.COLOR_JITTER);
      this.colors[offset] = Math.min(1, color.r * jitter);
      this.colors[offset + 1] = Math.min(1, color.g * jitter);
      this.colors[offset + 2] = Math.min(1, color.b * jitter);

      this.births[index] =
        this.time + (burst.wait ?? 0) + Math.random() * (burst.delay ?? 0);
      this.lives[index] = burst.life * (0.7 + Math.random() * 0.6);
      this.sizes[index] = burst.size * (0.7 + Math.random() * 0.6);
      this.gravities[index] = burst.gravity;
    }
    this.particles.flush();
  }

  private ring(
    point: THREE.Vector3,
    normal: THREE.Vector3,
    color: number,
    duration: number,
    size: number,
    opacity: number,
  ): void {
    let ring = this.rings.find((candidate) => !candidate.active);
    ring ??= this.rings.reduce((most, candidate) =>
      most.elapsed / most.duration > candidate.elapsed / candidate.duration
        ? most
        : candidate,
    );
    ring.active = true;
    ring.elapsed = 0;
    ring.duration = duration;
    ring.size = size;

    const mesh = ring.mesh;
    mesh.position.copy(point).addScaledVector(normal, ArrowVfx.RING_LIFT);
    mesh.quaternion.copy(
      this.quaternion.setFromUnitVectors(ArrowVfx.PLANE_NORMAL, normal),
    );
    mesh.scale.setScalar(size * ArrowVfx.RING_START_SCALE);
    const { uniforms } = mesh.material;
    (uniforms.uColor?.value as THREE.Color | undefined)?.set(color);
    if (uniforms.uOpacity) uniforms.uOpacity.value = opacity;
    if (uniforms.uProgress) uniforms.uProgress.value = 0;
    mesh.visible = true;
  }
}
