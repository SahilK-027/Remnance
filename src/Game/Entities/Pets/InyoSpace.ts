import * as THREE from 'three';
import { INYO_SPACE } from '../../../Config/pets';
import type { BirdTarget } from '../../../Types/pets';
import { steerRound } from '../../Utils/steerRound';

export default class InyoSpace {
  private readonly player: BirdTarget;
  private readonly centre: THREE.Vector3;
  private readonly offset: THREE.Vector3;

  public constructor(player: BirdTarget) {
    this.player = player;
    this.centre = new THREE.Vector3();
    this.offset = new THREE.Vector3();
  }

  public goAround(from: THREE.Vector3, target: THREE.Vector3): void {
    this.setCentre();
    steerRound(
      from,
      target,
      this.centre,
      INYO_SPACE.across + INYO_SPACE.margin,
    );
  }

  public leave(target: THREE.Vector3): void {
    this.push(target, INYO_SPACE.across + INYO_SPACE.margin);
  }

  public keepOut(
    position: THREE.Vector3,
    velocity: THREE.Vector3,
    playerVelocity: THREE.Vector3,
    delta: number,
  ): void {
    const { offset } = this;
    if (!this.push(position, INYO_SPACE.across, INYO_SPACE.push * delta))
      return;
    const into =
      (velocity.x - playerVelocity.x) * offset.x +
      (velocity.z - playerVelocity.z) * offset.z;
    if (into >= 0) return;
    const slowed = Math.min(-into, INYO_SPACE.brake * delta);
    velocity.x += slowed * offset.x;
    velocity.z += slowed * offset.z;
  }

  private setCentre(): void {
    this.centre.copy(this.player.position);
    this.centre.y += INYO_SPACE.middle;
  }

  private push(
    position: THREE.Vector3,
    across: number,
    most = Infinity,
  ): boolean {
    this.setCentre();
    const { offset } = this;
    offset.copy(position).sub(this.centre);
    const level = offset.y / INYO_SPACE.up;
    if (Math.abs(level) >= 1) return false;
    const room = across * Math.sqrt(1 - level * level);
    offset.y = 0;
    const distance = offset.length();
    if (distance >= room) return false;
    if (distance < 1e-3)
      offset.set(
        -Math.sin(this.player.facing),
        0,
        -Math.cos(this.player.facing),
      );
    else offset.divideScalar(distance);
    position.addScaledVector(offset, Math.min(room - distance, most));
    return true;
  }
}
