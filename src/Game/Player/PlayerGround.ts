import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PLAYER } from '../../Config/player';
import type { RayHit } from '../../Types/physics';
import type Physics from '../Physics/Physics';
import type HeightField from '../World/Terrain/HeightField';

export default class PlayerGround {
  private static readonly RAY_LENGTH = 10; // m
  private static readonly STAY_GROUNDED_SCALE = 1.5;

  private readonly physics: Physics;
  private readonly heightField: HeightField;
  private readonly centre: THREE.Vector3;
  private readonly hit: RayHit;
  private fallSteps: number;

  public isGrounded: boolean;
  public isFalling: boolean;

  public constructor(physics: Physics, heightField: HeightField) {
    this.physics = physics;
    this.heightField = heightField;
    this.centre = new THREE.Vector3();
    this.hit = {
      hit: false,
      distance: 0,
      point: new THREE.Vector3(),
      normal: new THREE.Vector3(),
      colliderHandle: null,
    };
    this.fallSteps = 0;
    this.isGrounded = false;
    this.isFalling = false;
  }

  public updateGrounded(body: RAPIER.RigidBody): void {
    const translation = body.translation();
    const verticalSpeed = body.linvel().y;
    this.centre.set(translation.x, translation.y, translation.z);
    const feetY = translation.y - PLAYER.height / 2;

    this.physics.castGround(this.centre, PlayerGround.RAY_LENGTH, this.hit);
    const distance = this.hit.hit
      ? feetY - this.hit.point.y
      : Number.POSITIVE_INFINITY;
    this.isGrounded = this.isGrounded
      ? distance < PLAYER.groundDistance * PlayerGround.STAY_GROUNDED_SCALE
      : distance < PLAYER.groundDistance &&
        Math.abs(verticalSpeed) < PLAYER.maxGroundingSpeed;
  }

  public updateFalling(body: RAPIER.RigidBody, isJumping: boolean): void {
    if (isJumping) {
      this.isFalling = false;
      this.fallSteps = 0;
      return;
    }

    const translation = body.translation();
    const verticalSpeed = body.linvel().y;
    const clearance =
      translation.y -
      PLAYER.height / 2 -
      this.heightField.getHeight(translation.x, translation.z);
    const dropping =
      clearance > PLAYER.fallMinClearance &&
      verticalSpeed < -PLAYER.fallMinDownSpeed;
    this.fallSteps = dropping ? this.fallSteps + 1 : 0;

    if (this.isFalling) {
      if (clearance < PLAYER.maxStepHeight) this.isFalling = false;
    } else if (this.fallSteps >= PLAYER.fallEnterSteps) {
      this.isFalling = true;
    }
  }
}
