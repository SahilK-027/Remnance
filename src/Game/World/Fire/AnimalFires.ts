import * as THREE from 'three';
import { FIRE } from '../../../Config/fire';
import { WATER } from '../../../Config/water';
import type { Huntable } from '../../../Types/archery';
import type { Burnable, BurningAnimal, BurnSpot } from '../../../Types/fire';
import type FlameCards from './FlameCards';

export default class AnimalFires {
  private static readonly OUT = 0.03; // heat too low to see
  private static readonly SMOKES_FROM = 0.25; // smaller flames give no smoke

  private readonly flames: FlameCards;
  private readonly animals: Burnable[];
  private readonly burning: Set<BurningAnimal>;
  private readonly spot: BurnSpot;
  private isWet: boolean;

  public constructor(flames: FlameCards) {
    this.flames = flames;
    this.animals = [];
    this.burning = new Set();
    this.spot = {
      centre: new THREE.Vector3(),
      yaw: 0,
      scale: 1,
      isAlive: false,
    };
    this.isWet = false;
  }

  public add(animal: Burnable): void {
    this.animals.push(animal);
  }

  public strike(huntable: Huntable, huntIndex: number): void {
    const animal = this.animals.find((each) => each === huntable);
    if (!animal) return;
    this.light(animal, animal.burnIndex?.(huntIndex) ?? huntIndex);
  }

  public light(animal: Burnable, index: number): void {
    const { spot } = this;
    if (this.isWet || index < 0 || !animal.burnSpot(index, spot)) return;
    if (spot.centre.y < WATER.level) return;
    const { lasting, afterDeath, maxBurning } = FIRE.animals;
    const timeLeft = spot.isAlive ? lasting : afterDeath;
    for (const fire of this.burning) {
      if (fire.animal !== animal || fire.index !== index) continue;
      fire.timeLeft = timeLeft;
      return;
    }
    if (this.burning.size >= maxBurning) return;
    this.burning.add({
      animal,
      index,
      seed: Math.random(),
      age: 0,
      timeLeft,
      sinceDamage: 0,
      heat: 0,
    });
    if (spot.isAlive) animal.panic(index);
  }

  public putOut(): void {
    this.burning.clear();
  }

  public catchFrom(isInFire: (feet: THREE.Vector3Like) => boolean): void {
    for (const animal of this.animals)
      animal.forEachLive((index, feet) => {
        if (isInFire(feet)) this.light(animal, index);
      });
  }

  public update(delta: number, isWet: boolean): void {
    this.isWet = isWet;
    for (const fire of this.burning) this.burn(fire, delta);
  }

  private burn(fire: BurningAnimal, delta: number): void {
    const { spot } = this;
    const { animal, index } = fire;
    if (!animal.burnSpot(index, spot)) {
      this.burning.delete(fire);
      return;
    }
    const { every, afterDeath } = FIRE.animals;
    fire.age += delta;
    fire.timeLeft = Math.max(0, fire.timeLeft - delta);
    if (!spot.isAlive) fire.timeLeft = Math.min(fire.timeLeft, afterDeath);
    if (this.isWet || spot.centre.y < WATER.level) fire.timeLeft = 0;
    const isAlight = fire.timeLeft > 0;
    const { rise, fall } = FIRE.player;
    fire.heat = THREE.MathUtils.damp(
      fire.heat,
      isAlight ? 1 : 0,
      isAlight ? rise : fall,
      delta,
    );
    if (!isAlight && fire.heat < AnimalFires.OUT) {
      this.burning.delete(fire);
      return;
    }
    this.draw(fire);
    if (!isAlight || !spot.isAlive) return;
    fire.sinceDamage += delta;
    if (fire.sinceDamage < every) return;
    fire.sinceDamage = 0;
    animal.scorch(index);
  }

  private draw({ animal, seed, age, heat }: BurningAnimal): void {
    const { flames, spot } = this;
    const { centre, yaw, scale } = spot;
    const look = animal.burnLook;
    const size = look.size * scale;
    const back = centre.y + look.rise * scale;
    const { flameHeat } = FIRE.player;
    const glare = heat < 0.7 ? heat : heat * flameHeat;
    for (let index = 0; index < look.flames; index++) {
      const share = look.flames > 1 ? index / (look.flames - 1) - 0.5 : 0;
      const along = (share * look.spread + look.ahead) * scale;
      const x = centre.x + Math.sin(yaw) * along;
      const z = centre.z + Math.cos(yaw) * along;
      const roll = (seed + index * 0.37) % 1;
      const width = size * (0.85 + roll * 0.3);
      flames.addFlame(x, back, z, width, roll, glare);
    }
    const { x, y, z } = centre;
    flames.addEmber(x, y, z, seed, age, heat);
    if (size < AnimalFires.SMOKES_FROM) return;
    flames.add('glow', x, y, z, size * 3, seed, heat);
    flames.addSmoke(x, y + size, z, seed, age, size * 1.6, heat);
  }
}
