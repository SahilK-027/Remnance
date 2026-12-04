import * as THREE from 'three';
import type { BirdRoam, WaypointRoamConfig } from '../../../Types/pets';
import { rollRange } from '../../Utils/random';
import type FlightBounds from './FlightBounds';

export default class WaypointRoam implements BirdRoam {
  private static readonly MOVING_SQ = 0.0004; // (m/s)², slower and her heading is noise
  private static readonly DWELL_AHEAD = 2; // m ahead of her heading she drifts toward

  private readonly config: WaypointRoamConfig;
  private readonly bounds: FlightBounds;
  private readonly waypoint: THREE.Vector3;
  private bearing: number; // rad round Inyo
  private legTime: number; // s on this leg
  private dwellLeft: number; // s, above 0 while looking round

  public readonly target: THREE.Vector3;

  public constructor(config: WaypointRoamConfig, bounds: FlightBounds) {
    this.config = config;
    this.bounds = bounds;
    this.waypoint = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.bearing = Math.random() * Math.PI * 2;
    this.legTime = 0;
    this.dwellLeft = 0;
  }

  public begin(player: THREE.Vector3, velocity: THREE.Vector3): void {
    this.bearing =
      velocity.lengthSq() > WaypointRoam.MOVING_SQ
        ? Math.atan2(velocity.x, velocity.z)
        : Math.random() * Math.PI * 2;
    this.pick(player);
  }

  public update(
    delta: number,
    bird: THREE.Vector3,
    player: THREE.Vector3,
    heading: number,
  ): number {
    const config = this.config;
    const distance = bird.distanceTo(this.waypoint);
    if (this.dwellLeft > 0) {
      this.dwellLeft -= delta;
      if (this.dwellLeft <= 0) this.pick(player);
    } else {
      this.legTime += delta;
      if (distance < config.arrive || this.legTime > config.legTimeout)
        this.dwellLeft = rollRange(config.dwell);
    }
    if (this.dwellLeft <= 0)
      return config.speed * Math.min(distance / config.slowFrom, 1);

    this.target.set(
      bird.x + Math.sin(heading) * WaypointRoam.DWELL_AHEAD,
      bird.y,
      bird.z + Math.cos(heading) * WaypointRoam.DWELL_AHEAD,
    );
    this.bounds.lift(this.target);
    return config.dwellSpeed;
  }

  private pick(player: THREE.Vector3): void {
    const config = this.config;
    if (Math.random() < config.veerChance)
      this.bearing += (Math.random() * 2 - 1) * config.turnSpread;
    else this.bearing = Math.random() * Math.PI * 2;
    const distance = rollRange(config.distance);
    this.waypoint.set(
      player.x + Math.sin(this.bearing) * distance,
      player.y + rollRange(config.height),
      player.z + Math.cos(this.bearing) * distance,
    );
    this.bounds.lift(this.waypoint);
    this.target.copy(this.waypoint);
    this.legTime = 0;
    this.dwellLeft = 0;
  }
}
