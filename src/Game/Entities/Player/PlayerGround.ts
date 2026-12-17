import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PLAYER } from '../../../Config/player';
import type { RayHit } from '../../../Types/physics';
import Physics from '../../Core/Physics/Physics';
import type HeightField from '../../World/Terrain/HeightField';

export default class PlayerGround {
  private static readonly RAY_LENGTH = 10; // m
  private static readonly STAY_GROUNDED_SCALE = 1.5;
  private static readonly AIR_LAUNCH_STEPS = 20; // about 0.33 s at 60 Hz

  private readonly physics: Physics;
  private readonly heightField: HeightField;
  private readonly centre: THREE.Vector3;
  private fallSteps: number;
  private airLaunchSteps: number; // fixed steps after a launch before landing may end the fall
  private distance: number; // m
  private verticalSpeed: number;

  public readonly hit: RayHit;

  public isGrounded: boolean;
  public isFalling: boolean;
  public isLaunched: boolean; // thrown by a launch and not yet landed, keeps its sideways speed
  public isOnTerrain: boolean; // standing over the terrain, not on a rock, spire or platform
  public isIndoors: boolean; // in a shrine hall, where fall clearance comes from the ground ray, not the terrain

  public constructor(physics: Physics, heightField: HeightField) {
    this.physics = physics;
    this.heightField = heightField;
    this.centre = new THREE.Vector3();
    this.hit = Physics.createRayHit();
    this.fallSteps = 0;
    this.airLaunchSteps = 0;
    this.distance = Number.POSITIVE_INFINITY;
    this.verticalSpeed = 0;
    this.isGrounded = false;
    this.isFalling = false;
    this.isLaunched = false;
    this.isOnTerrain = true;
    this.isIndoors = false;
  }

  public get clearance(): number {
    return this.distance;
  }

  public get isAirborne(): boolean {
    return this.distance > PLAYER.airborneClearance;
  }

  public resetFall(): void {
    this.isFalling = false;
    this.isLaunched = false;
    this.fallSteps = 0;
  }

  public beginAirLaunch(): void {
    this.isFalling = true;
    this.fallSteps = PLAYER.fallEnterSteps;
    this.airLaunchSteps = PlayerGround.AIR_LAUNCH_STEPS;
    this.isLaunched = true;
  }

  public sense(body: RAPIER.RigidBody): void {
    const translation = body.translation();
    this.verticalSpeed = body.linvel().y;
    this.centre.set(translation.x, translation.y, translation.z);
    const feetY = translation.y - PLAYER.height / 2;

    this.physics.castGround(this.centre, PlayerGround.RAY_LENGTH, this.hit);
    this.distance = this.hit.hit
      ? feetY - this.hit.point.y
      : Number.POSITIVE_INFINITY;
    this.isOnTerrain =
      !this.hit.hit ||
      Math.abs(
        this.hit.point.y -
          this.heightField.getHeight(this.hit.point.x, this.hit.point.z),
      ) < PLAYER.terrainBand;
  }

  public updateGrounded(isSwimming: boolean): void {
    if (isSwimming) {
      this.isGrounded = false;
      this.isLaunched = false;
      return;
    }
    this.isGrounded = this.isGrounded
      ? this.distance < PLAYER.groundDistance * PlayerGround.STAY_GROUNDED_SCALE
      : this.distance < PLAYER.groundDistance &&
        Math.abs(this.verticalSpeed) < PLAYER.maxGroundingSpeed;
    if (this.isGrounded && this.airLaunchSteps === 0) this.isLaunched = false;
  }

  public updateFalling(body: RAPIER.RigidBody, isJumping: boolean): void {
    if (isJumping) {
      this.isFalling = false;
      this.isLaunched = false;
      this.fallSteps = 0;
      return;
    }

    const translation = body.translation();
    const verticalSpeed = body.linvel().y;
    const clearance = this.isIndoors
      ? this.distance
      : Math.min(
          this.distance,
          translation.y -
            PLAYER.height / 2 -
            this.heightField.getHeight(translation.x, translation.z),
        );
    const dropping =
      clearance > PLAYER.fallMinClearance &&
      verticalSpeed < -PLAYER.fallMinDownSpeed;
    this.fallSteps = dropping ? this.fallSteps + 1 : 0;
    if (this.airLaunchSteps > 0) this.airLaunchSteps--;

    if (this.isFalling) {
      if (clearance < PLAYER.maxStepHeight && this.airLaunchSteps === 0) {
        this.isFalling = false;
        this.isLaunched = false;
      }
    } else if (this.fallSteps >= PLAYER.fallEnterSteps) {
      this.isFalling = true;
    }
  }
}
