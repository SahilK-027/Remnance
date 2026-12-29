import * as THREE from 'three';
import { BONKIES } from '../../../Config/bonkies';
import { pickRandom, randomBetween } from '../../Utils/random';
import ThrownPuffs from './ThrownPuffs';
import ThrownStones from './ThrownStones';

type DustColor = keyof typeof BONKIES.dust.colors;

export default class BonkieDust {
  private static readonly STILL = new THREE.Vector3();

  private readonly clock: THREE.IUniform<number>;
  private readonly clods: ThrownPuffs;
  private readonly haze: ThrownPuffs;
  private readonly stones: ThrownStones;
  private readonly colors: Readonly<Record<DustColor, readonly THREE.Color[]>>;
  private readonly hazeColors: {
    readonly sand: THREE.Color;
    readonly bone: THREE.Color;
  };
  private readonly at: THREE.Vector3;
  private readonly velocity: THREE.Vector3;

  public constructor(scene: THREE.Scene, clods: THREE.Texture) {
    const { dust } = BONKIES;
    this.clock = { value: 0 };
    this.clods = new ThrownPuffs(dust.clods, false, clods, this.clock);
    this.haze = new ThrownPuffs(dust.haze, true, clods, this.clock);
    this.haze.mesh.renderOrder = dust.hazeOrder;
    this.stones = new ThrownStones(dust.stones, this.clock);
    const paint = (list: readonly number[]): readonly THREE.Color[] =>
      list.map((color) => new THREE.Color(color));
    this.colors = {
      earth: paint(dust.colors.earth),
      rock: paint(dust.colors.rock),
      sand: paint(dust.colors.sand),
      bone: paint(dust.colors.bone),
    };
    this.hazeColors = {
      sand: new THREE.Color(dust.colors.sand[1]),
      bone: new THREE.Color(dust.colors.bone[1]),
    };
    this.at = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    scene.add(...this.roots);
  }

  public get roots(): readonly THREE.Object3D[] {
    return [this.clods.mesh, this.haze.mesh, this.stones.mesh];
  }

  public breakGround(
    x: number,
    ground: number,
    z: number,
    power: number,
    width: number,
  ): void {
    const { at, velocity } = this;
    const lift = Math.sqrt(power);
    for (let i = 0; i < 12 * power; i++) {
      this.scatter(x, z, width, ground + randomBetween(-0.06, 0.05));
      this.outward(x, z, randomBetween(1.2, 3), randomBetween(1.4, 3.9) * lift);
      this.clods.add({
        at,
        velocity,
        size: randomBetween(0.14, 0.32) * (0.7 + 0.3 * power),
        life: randomBetween(0.45, 0.8),
        fall: 7.5,
        drag: 0.8,
        stretch: 0.8,
        grow: 0.35,
        color: this.pick('earth'),
      });
    }
    for (let i = 0; i < 6 * power; i++) {
      this.scatter(x, z, width * 1.3, ground + 0.03);
      this.outward(x, z, 1, 0);
      velocity.normalize().multiplyScalar(randomBetween(0.4, 1.1));
      velocity.y = randomBetween(0.3, 0.9);
      this.clods.add({
        at,
        velocity,
        size: randomBetween(0.18, 0.33),
        life: randomBetween(0.5, 0.95),
        fall: 2.2,
        drag: 2.4,
        color: this.pick('earth'),
      });
    }
    for (let i = 0; i < 15 * power; i++) {
      this.scatter(x, z, width, ground + 0.03);
      this.outward(x, z, randomBetween(2, 6), randomBetween(1.6, 4.4) * lift);
      const size =
        0.021 + 0.045 * Math.random() * Math.random() * (0.7 + power * 0.5);
      this.stones.add({
        at,
        velocity,
        size,
        ground,
        color: this.pick('rock'),
      });
    }
    for (let i = 0; i < 18 * power; i++) {
      this.scatter(x, z, width * 1.1, ground + 0.03);
      this.outward(x, z, randomBetween(1.5, 6), randomBetween(1, 3.8) * lift);
      this.stones.add({
        at,
        velocity,
        size: randomBetween(0.008, 0.014),
        life: randomBetween(0.8, 1.4),
        ground,
        color: this.pick('sand'),
      });
    }
    for (let i = 0; i < 2 * power; i++) {
      this.scatter(x, z, width * 1.2, ground + 0.12);
      this.outward(x, z, 1.4, randomBetween(0.25, 0.6));
      this.haze.add({
        at,
        velocity,
        size: randomBetween(0.5, 0.8),
        life: randomBetween(0.8, 1.2),
        drag: 1.6,
        grow: 0.8,
        alpha: 0.42,
        color: this.hazeColors.sand,
      });
    }
  }

  public closeGround(
    x: number,
    ground: number,
    z: number,
    power: number,
    width: number,
  ): void {
    const { at, velocity } = this;
    for (let i = 0; i < 7 * power; i++) {
      this.ringed(x, z, width * randomBetween(1.1, 2), ground + 0.02);
      this.outward(x, z, -randomBetween(1.6, 2.6), randomBetween(0.6, 1.7));
      this.clods.add({
        at,
        velocity,
        size: randomBetween(0.13, 0.27) * (0.7 + 0.3 * power),
        life: randomBetween(0.4, 0.65),
        fall: 7.5,
        drag: 0.8,
        stretch: 0.6,
        grow: 0.3,
        color: this.pick('earth'),
      });
    }
    for (let i = 0; i < 9 * power; i++) {
      this.ringed(x, z, width * randomBetween(1.1, 2.2), ground + 0.03);
      this.outward(x, z, -randomBetween(1, 2), randomBetween(0.5, 1.6));
      this.stones.add({
        at,
        velocity,
        size: randomBetween(0.009, 0.036),
        life: randomBetween(0.9, 1.5),
        ground,
        color: this.pick(Math.random() < 0.5 ? 'rock' : 'sand'),
      });
    }
    for (let i = 0; i < 1.5 * power; i++) {
      this.scatter(x, z, width, ground + 0.1);
      velocity.set(
        randomBetween(-0.3, 0.3),
        randomBetween(0.2, 0.45),
        randomBetween(-0.3, 0.3),
      );
      this.haze.add({
        at,
        velocity,
        size: randomBetween(0.4, 0.65),
        life: randomBetween(0.7, 1.1),
        drag: 1.6,
        grow: 0.8,
        alpha: 0.36,
        color: this.hazeColors.sand,
      });
    }
  }

  public dropMound(x: number, ground: number, z: number, life: number): void {
    const { at } = this;
    for (let i = 0; i < 40; i++) {
      const angle = randomBetween(0, Math.PI * 2);
      const distance = randomBetween(0.22, 0.66);
      const size = randomBetween(0.028, 0.075) * (1.25 - distance);
      const rest = size * 0.25;
      at.set(
        x + Math.cos(angle) * distance * 1.15,
        ground + rest,
        z + Math.sin(angle) * distance,
      );
      this.stones.add({
        at,
        velocity: BonkieDust.STILL,
        size,
        width: 1,
        height: 0.7,
        depth: 1,
        ground,
        rest,
        life,
        wait: randomBetween(0.1, 0.8),
        color: this.pick('earth'),
      });
    }
  }

  public crumble({ x, y, z }: THREE.Vector3Like, ground: number): void {
    const { at, velocity } = this;
    at.set(x + randomBetween(-0.13, 0.13), y, z + randomBetween(-0.13, 0.13));
    velocity.set(
      randomBetween(-0.4, 0.4),
      randomBetween(-0.2, 0.5),
      randomBetween(-0.4, 0.4),
    );
    this.stones.add({
      at,
      velocity,
      size:
        Math.random() < 0.3
          ? randomBetween(0.013, 0.027)
          : randomBetween(0.007, 0.012),
      life: randomBetween(0.9, 1.4),
      ground,
      color: this.pick(Math.random() < 0.5 ? 'earth' : 'sand'),
    });
  }

  public scrape({ x, z }: THREE.Vector3Like, ground: number): void {
    const { at, velocity } = this;
    at.set(x, ground + 0.03, z);
    velocity.set(
      randomBetween(-1.1, 1.1),
      randomBetween(0.7, 1.9),
      randomBetween(-1.1, 1.1),
    );
    this.stones.add({
      at,
      velocity,
      size: randomBetween(0.008, 0.026),
      life: randomBetween(0.7, 1.1),
      ground,
      color: this.pick(Math.random() < 0.5 ? 'earth' : 'sand'),
    });
  }

  public chip(from: THREE.Vector3Like, ground: number, power: number): void {
    const { at, velocity } = this;
    for (let i = 0; i < 4 * power; i++) {
      this.spray(-0.3, 1, 0.8, 2.3);
      at.copy(from).addScaledVector(velocity, 0.06);
      this.haze.add({
        at,
        velocity,
        size: randomBetween(0.32, 0.52),
        life: randomBetween(0.4, 0.7),
        drag: 3.2,
        grow: 0.9,
        alpha: 0.55,
        color: this.hazeColors.bone,
      });
    }
    for (let i = 0; i < 18 * power; i++) {
      this.spray(-0.1, 1.2, 1.4, 4);
      at.copy(from).addScaledVector(velocity, 0.05);
      this.stones.add({
        at,
        velocity,
        size: randomBetween(0.009, 0.026),
        life: randomBetween(1, 1.7),
        width: randomBetween(0.5, 0.8),
        height: randomBetween(0.4, 0.7),
        depth: randomBetween(1.2, 2.2),
        ground,
        color: this.pick('bone'),
      });
    }
  }

  public burstBone(
    centre: THREE.Vector3,
    turn: THREE.Quaternion,
    points: readonly THREE.Vector3[],
    ground: number,
    size: number,
  ): void {
    const { at, velocity } = this;
    const y = Math.max(centre.y, ground + 0.05);
    for (let i = 0; i < 9 * size; i++) {
      this.spray(0.35, 1.3, 1, 2.9);
      at.copy(pickRandom(points))
        .multiplyScalar(randomBetween(0.3, 0.9))
        .applyQuaternion(turn)
        .add(centre);
      at.y = Math.max(at.y, ground + 0.03);
      this.stones.add({
        at,
        velocity,
        size: randomBetween(0.013, 0.036) * (0.75 + size * 0.3),
        life: randomBetween(0.45, 0.85),
        width: randomBetween(0.45, 0.8),
        height: randomBetween(0.35, 0.7),
        depth: randomBetween(1.1, 2),
        ground,
        color: this.pick('bone'),
      });
    }
    for (let i = 0; i < 5 * size; i++) {
      this.spray(0, 0.8, 0.8, 2);
      at.copy(centre).setY(y).addScaledVector(velocity, 0.03);
      this.clods.add({
        at,
        velocity,
        size: randomBetween(0.1, 0.2) * (0.72 + size * 0.42),
        life: randomBetween(0.22, 0.4),
        drag: 4,
        grow: 0.8,
        color: this.pick('bone'),
      });
    }
    for (let i = 0; i < 1.4 * size; i++) {
      this.spray(0.1, 0.7, 0.5, 1.2);
      this.haze.add({
        at: at.copy(centre).setY(y),
        velocity,
        size: randomBetween(0.36, 0.52) * (0.6 + size * 0.35),
        life: randomBetween(0.4, 0.7),
        drag: 3,
        grow: 1,
        alpha: 0.6,
        color: this.hazeColors.bone,
      });
    }
  }

  public thud(
    { x, z }: { readonly x: number; readonly z: number },
    ground: number,
    size: number,
  ): void {
    const { at, velocity } = this;
    for (let i = 0; i < 2; i++) {
      this.scatter(x, z, 0.08, ground + 0.04);
      this.outward(x, z, 1, 0);
      velocity.normalize().multiplyScalar(0.6);
      velocity.y = 0.25;
      this.haze.add({
        at,
        velocity,
        size,
        life: randomBetween(0.4, 0.7),
        drag: 2.5,
        grow: 1,
        alpha: 0.35,
        color: this.hazeColors.sand,
      });
    }
  }

  public update(delta: number): void {
    this.clock.value += delta;
    this.clods.update();
    this.haze.update();
    this.stones.update();
  }

  public destroy(): void {
    this.clods.destroy();
    this.haze.destroy();
    this.stones.destroy();
  }

  private pick(color: DustColor): THREE.Color {
    return pickRandom(this.colors[color]);
  }

  private scatter(x: number, z: number, within: number, y: number): void {
    this.ringed(x, z, Math.sqrt(Math.random()) * within, y);
  }

  private ringed(x: number, z: number, distance: number, y: number): void {
    const angle = Math.random() * Math.PI * 2;
    this.at.set(
      x + Math.cos(angle) * distance,
      y,
      z + Math.sin(angle) * distance,
    );
  }

  private outward(x: number, z: number, rate: number, up: number): void {
    this.velocity.set((this.at.x - x) * rate, up, (this.at.z - z) * rate);
  }

  private spray(low: number, high: number, slow: number, fast: number): void {
    this.velocity
      .set(randomBetween(-1, 1), randomBetween(low, high), randomBetween(-1, 1))
      .normalize()
      .multiplyScalar(randomBetween(slow, fast));
  }
}
