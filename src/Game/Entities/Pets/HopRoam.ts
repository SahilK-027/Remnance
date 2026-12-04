import * as THREE from 'three';
import type { TimeRange } from '../../../Types/animals';
import type { BirdRoam, HopRoamConfig } from '../../../Types/pets';
import { rollRange } from '../../Utils/random';
import type FlightBounds from './FlightBounds';

export default class HopRoam implements BirdRoam {
  private readonly config: HopRoamConfig;
  private readonly bounds: FlightBounds;
  private isNear: boolean;
  private hopTime: number; // s on this hop

  public readonly target: THREE.Vector3;

  public constructor(config: HopRoamConfig, bounds: FlightBounds) {
    this.config = config;
    this.bounds = bounds;
    this.target = new THREE.Vector3();
    this.isNear = false;
    this.hopTime = 0;
  }

  public begin(player: THREE.Vector3): void {
    this.hop(player, true);
  }

  public update(
    delta: number,
    bird: THREE.Vector3,
    player: THREE.Vector3,
  ): number | null {
    const config = this.config;
    this.hopTime += delta;
    const isThere = bird.distanceTo(this.target) < config.arrive;
    const limit = this.isNear ? config.nearTime : config.farTime;
    if (!isThere && this.hopTime <= limit) return config.speed;
    if (this.isNear || Math.random() >= config.again) return null;
    this.hop(player, false);
    return config.speed;
  }

  private hop(player: THREE.Vector3, isNear: boolean): void {
    const ring = isNear ? this.config.near : this.config.far;
    this.isNear = isNear;
    this.hopTime = 0;
    this.place(player, ring.distance, ring.height);
  }

  private place(
    player: THREE.Vector3,
    distance: TimeRange,
    height: TimeRange,
  ): void {
    const angle = Math.random() * Math.PI * 2;
    const reach = rollRange(distance);
    this.target.set(
      player.x + Math.cos(angle) * reach,
      player.y + rollRange(height),
      player.z + Math.sin(angle) * reach,
    );
    this.bounds.lift(this.target);
  }
}
