import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { PLAYER } from '../../Config/player';
import type { PlayerClip } from '../../Types/player';
import type Input from '../Core/Input';
import type InterpolatedBody from '../Physics/InterpolatedBody';
import type Physics from '../Physics/Physics';
import { lerpAngle, shortestAngle } from '../Utils/angle';
import type HeightField from '../World/Terrain/HeightField';
import PlayerAnimation from './PlayerAnimation';

export default class Player {
  private static readonly SNAP_ANGLE = 0.01;

  private readonly scene: THREE.Scene;
  private readonly physics: Physics;
  private readonly heightField: HeightField;
  private readonly input: Input;
  private readonly root: THREE.Object3D; // feet at the origin, turned by yaw
  private readonly animation: PlayerAnimation;
  private readonly body: InterpolatedBody;
  private readonly centre: THREE.Vector3; // interpolated capsule centre
  private readonly velocity: { x: number; y: number; z: number };
  private yaw: number; // rad, facing after the latest fixed step
  private previousYaw: number; // rad, facing before the latest fixed step

  public readonly position: THREE.Vector3; // interpolated feet position
  public isMoving: boolean;
  public isSprinting: boolean;

  public constructor(
    scene: THREE.Scene,
    physics: Physics,
    heightField: HeightField,
    input: Input,
    model: GLTF,
    spawn: THREE.Vector3,
  ) {
    this.scene = scene;
    this.physics = physics;
    this.heightField = heightField;
    this.input = input;
    this.centre = new THREE.Vector3();
    this.velocity = { x: 0, y: 0, z: 0 };
    this.yaw = 0;
    this.previousYaw = 0;
    this.position = spawn.clone();
    this.isMoving = false;
    this.isSprinting = false;

    this.root = model.scene;
    this.root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = true;
      child.receiveShadow = true;
      child.frustumCulled = false;
    });
    this.scene.add(this.root);
    this.animation = new PlayerAnimation(this.root, model.animations);

    this.body = this.createBody(spawn);
    this.update(1, 0);
  }

  public fixedUpdate(cameraYaw: number, fixedDelta: number): void {
    const inputX =
      Number(this.input.isHeld('left')) - Number(this.input.isHeld('right'));
    const inputZ =
      Number(this.input.isHeld('forward')) -
      Number(this.input.isHeld('backward'));
    const current = this.body.body.linvel();

    this.previousYaw = this.yaw;
    this.isMoving = inputX !== 0 || inputZ !== 0;
    this.isSprinting = this.isMoving && this.input.isHeld('sprint');
    this.velocity.x = 0;
    this.velocity.y = current.y;
    this.velocity.z = 0;

    if (this.isMoving) {
      const moveAngle = Math.atan2(inputX, inputZ) + cameraYaw;
      const speed =
        PLAYER.walkSpeed * (this.isSprinting ? PLAYER.sprintMultiplier : 1);
      this.velocity.x = Math.sin(moveAngle) * speed;
      this.velocity.z = Math.cos(moveAngle) * speed;
      this.velocity.y = this.followDownhill(current.y, speed);
      this.turnToward(moveAngle, fixedDelta);
    }

    this.body.body.setLinvel(this.velocity, true);
  }

  public update(alpha: number, delta: number): void {
    this.body.getPosition(alpha, this.centre);
    this.position.set(
      this.centre.x,
      this.centre.y - PLAYER.height / 2,
      this.centre.z,
    );
    this.root.position.copy(this.position);
    this.root.rotation.y = lerpAngle(this.previousYaw, this.yaw, alpha);
    this.animation.play(this.clip());
    this.animation.update(delta);
  }

  public destroy(): void {
    this.physics.removeBody(this.body);
    this.animation.destroy();
    this.scene.remove(this.root);
  }

  private clip(): PlayerClip {
    if (!this.isMoving) return 'idle';
    return this.isSprinting ? 'sprint' : 'run';
  }

  private createBody(spawn: THREE.Vector3): InterpolatedBody {
    const body = this.physics.addBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(spawn.x, spawn.y + PLAYER.height / 2, spawn.z)
        .setLinearDamping(PLAYER.linearDamping)
        .lockRotations()
        .setCcdEnabled(true),
    );
    if (!body || !this.physics.world) {
      throw new Error('Player needs a loaded physics world');
    }

    this.physics.world.createCollider(
      RAPIER.ColliderDesc.capsule(
        PLAYER.height / 2 - PLAYER.radius,
        PLAYER.radius,
      )
        .setFriction(PLAYER.friction)
        .setRestitution(0)
        .setDensity(PLAYER.density),
      body.body,
    );
    this.physics.addTerrainPatch(body, this.heightField, this.position);
    return body;
  }

  private followDownhill(verticalSpeed: number, speed: number): number {
    const centre = this.body.body.translation();
    const groundHere = this.heightField.getHeight(centre.x, centre.z);
    const feetAboveGround = centre.y - PLAYER.height / 2 - groundHere;
    if (feetAboveGround >= PLAYER.maxStepHeight * 2) return verticalSpeed;

    const lookAheadTime = PLAYER.radius / speed;
    const groundAhead = this.heightField.getHeight(
      centre.x + this.velocity.x * lookAheadTime,
      centre.z + this.velocity.z * lookAheadTime,
    );
    const groundSpeed = (groundAhead - groundHere) / lookAheadTime;
    return groundSpeed < 0
      ? Math.min(verticalSpeed, groundSpeed)
      : verticalSpeed;
  }

  private turnToward(targetYaw: number, fixedDelta: number): void {
    const remaining = shortestAngle(this.yaw, targetYaw);
    if (Math.abs(remaining) <= Player.SNAP_ANGLE) return;

    const turn = PLAYER.turnSpeed * fixedDelta;
    this.yaw =
      Math.abs(remaining) <= turn
        ? targetYaw
        : this.yaw + Math.sign(remaining) * turn;
  }
}
