import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { BOAT } from '../../../Config/boat';
import { PLAYER } from '../../../Config/player';
import { WATER } from '../../../Config/water';
import type {
  BoatCourse,
  BoatEvents,
  BoatParams,
  BoatSetup,
  OarPose,
} from '../../../Types/boat';
import type { RayHit } from '../../../Types/physics';
import type { BoatSave } from '../../../Types/save';
import EventEmitter from '../../Core/EventEmitter';
import type Input from '../../Core/Input';
import type InterpolatedBody from '../../Core/Physics/InterpolatedBody';
import Physics from '../../Core/Physics/Physics';
import type Player from '../../Entities/Player/Player';
import PlayerSwim from '../../Entities/Player/PlayerSwim';
import type HeightField from '../../World/Terrain/HeightField';
import BoatOar from './BoatOar';
import BoatWake from './BoatWake';

export default class Boat {
  private static readonly SEAT_MARKER = 'SittingPosition';
  private static readonly GROUND_RAY_REACH = 10;

  private readonly scene: THREE.Scene;
  private readonly physics: Physics;
  private readonly input: Input;
  private readonly player: Player;
  private readonly heightField: HeightField;
  private readonly regionAt: BoatSetup['regionAt'];
  private readonly isBorderOpen: BoatSetup['isBorderOpen'];
  private readonly seatAnchor: THREE.Object3D;
  private readonly hullCentre: THREE.Vector3; // m, hull box centre in boat axes
  private readonly hullHalfLength: number;
  private readonly body: InterpolatedBody;
  private readonly wake: BoatWake | null;
  private readonly groundHit: RayHit;
  private readonly seat: THREE.Vector3;
  private readonly offset: THREE.Vector3;
  private readonly forward: THREE.Vector3;
  private readonly next: THREE.Vector3;
  private readonly probe: THREE.Vector3;
  private readonly centre: THREE.Vector3;
  private readonly disembark: THREE.Vector3;
  private bobTime: number;
  private idleTime: number;
  private pendingBoard: boolean; // Inyo was aboard when the page closed
  private exitSwims: boolean; // the last disembark spot is swimming depth

  public readonly events: EventEmitter<BoatEvents>;
  public readonly params: BoatParams;
  public readonly group: THREE.Object3D;
  public readonly hull: THREE.Object3D;
  public readonly oar: BoatOar;
  public isRiding: boolean;
  public course: BoatCourse | null; // set while the arrival scene moves the boat
  public speed: number;

  public constructor(setup: BoatSetup) {
    this.scene = setup.scene;
    this.physics = setup.physics;
    this.input = setup.input;
    this.player = setup.player;
    this.heightField = setup.heightField;
    this.regionAt = setup.regionAt;
    this.isBorderOpen = setup.isBorderOpen;
    this.events = new EventEmitter();
    this.params = Boat.defaultParams();
    this.group = new THREE.Object3D();
    this.hull = setup.boat.scene;
    this.hull.rotation.y = BOAT.modelYawOffset;
    this.group.add(this.hull);
    const box = new THREE.Box3().setFromObject(this.hull);
    this.hullCentre = box.getCenter(new THREE.Vector3());
    const halfSize = box.getSize(new THREE.Vector3());
    this.hullCentre.multiplyScalar(BOAT.scale);
    halfSize.multiplyScalar(BOAT.scale / 2);
    halfSize.x *= BOAT.colliderWidthScale;
    this.hullHalfLength = halfSize.z;
    this.seatAnchor = this.hull.getObjectByName(Boat.SEAT_MARKER) ?? this.hull;
    this.groundHit = Physics.createRayHit();
    this.seat = new THREE.Vector3();
    this.offset = new THREE.Vector3();
    this.forward = new THREE.Vector3();
    this.next = new THREE.Vector3();
    this.probe = new THREE.Vector3();
    this.centre = new THREE.Vector3();
    this.disembark = new THREE.Vector3();
    this.bobTime = 0;
    this.idleTime = 0;
    this.pendingBoard = false;
    this.exitSwims = false;
    this.isRiding = false;
    this.course = null;
    this.speed = 0;

    this.setPlacement(setup.save, setup.isRegionUnlocked);
    this.setModel();
    this.scene.add(this.group);
    this.body = this.createBody(halfSize);
    this.oar = new BoatOar({
      hull: this.group,
      player: setup.player,
      model: setup.oar.scene,
      hullScale: BOAT.scale,
    });
    this.wake = setup.foam ? new BoatWake(setup.foam) : null;
  }

  public get isPlayerNear(): boolean {
    return (
      this.group.position.distanceTo(this.player.position) <=
      BOAT.interactRadius
    );
  }

  public get snapshot(): BoatSave {
    return {
      x: this.group.position.x,
      z: this.group.position.z,
      yaw: this.group.rotation.y,
      inBoat: this.isRiding,
      spawn: Boat.spawnKey(),
    };
  }

  public interact(): void {
    if (this.isRiding) this.exit();
    else if (this.isPlayerNear) this.enter();
  }

  public embark(): void {
    this.isRiding = true;
    this.speed = 0;
    this.idleTime = Infinity;
    if (this.course) this.follow(this.course);

    this.player.enterBoat();
    this.oar.setPose('seated');
    this.snapPlayerToSeat();
  }

  public moor(feet: THREE.Vector3): void {
    const isAboard = this.isRiding;
    this.course = null;
    this.isRiding = false;
    this.speed = 0;
    this.placeAtHome();
    this.oar.setPose('rest');
    if (isAboard) this.player.leaveBoat(feet, false);
  }

  public setOarPoseLock(pose: OarPose | null): void {
    this.oar.poseLock = pose;
    if (!this.isRiding) return;
    if (pose === 'paddle') this.player.playSeated('paddle');
    else if (pose === 'seated') this.player.playSeated('sittingIdle');
  }

  public resetParams(): void {
    Object.assign(this.params, Boat.defaultParams());
  }

  public update(delta: number): void {
    if (this.pendingBoard) {
      this.pendingBoard = false;
      this.enter();
    }

    this.bobTime += delta;
    this.group.position.y =
      WATER.level +
      BOAT.floatOffset +
      Math.sin(this.bobTime * BOAT.bobFrequency) * BOAT.bobAmplitude;

    if (this.isRiding) {
      if (this.course) this.follow(this.course);
      else this.drive(delta);
      this.snapPlayerToSeat();
    }

    this.oar.update(delta, this.wantedOarPose());
    this.syncBody();
    const isPaddling = this.isRiding && this.player.clipName === 'paddle';
    const blade = isPaddling ? this.oar.bladeTip() : null;
    this.wake?.update(delta, this.group, this.speed, blade);
  }

  public destroy(): void {
    if (this.isRiding) this.exit();
    this.physics.removeBody(this.body);
    this.wake?.destroy();
    this.oar.destroy();
    this.group.removeFromParent();
    this.events.destroy();
  }

  public disembarkPosition(): THREE.Vector3 {
    const out = this.disembark
      .set(BOAT.exitSideOffset, 0, 0)
      .applyQuaternion(this.group.quaternion)
      .add(this.group.position);
    const bed = this.heightField.getHeight(out.x, out.z);
    this.exitSwims = WATER.level - bed >= PLAYER.swim.minDepth;
    out.y = this.exitSwims ? PlayerSwim.restFeetY() : bed;
    return out;
  }

  private enter(): void {
    if (this.isRiding) return;

    this.events.emit('boarded');
    this.embark();
  }

  private exit(): void {
    if (!this.isRiding) return;

    this.isRiding = false;
    this.speed = 0;

    const side = this.disembarkPosition();
    this.oar.setPose('rest');
    this.player.leaveBoat(side, this.exitSwims);
  }

  private follow({ x, z, yaw, speed, isPaddling }: BoatCourse): void {
    this.group.position.x = x;
    this.group.position.z = z;
    this.group.rotation.y = yaw;
    this.speed = speed;
    this.player.playSeated(isPaddling ? 'paddle' : 'sittingIdle');
  }

  private drive(delta: number): void {
    const { params, input } = this;
    const isLocked = this.player.isControlLocked;
    const turn = isLocked
      ? 0
      : Number(input.isHeld('left')) - Number(input.isHeld('right'));
    const thrust = isLocked
      ? 0
      : Number(input.isHeld('forward')) - Number(input.isHeld('backward'));
    const hasInput = turn !== 0 || thrust !== 0;

    const tired = this.player.stepPaddleStamina(delta, hasInput)
      ? PLAYER.stamina.paddleTiredSpeed
      : 1;
    const maxSpeed = params.maxSpeed * tired;

    if (turn !== 0) this.group.rotation.y += turn * params.turnRate * delta;
    if (thrust !== 0)
      this.speed += thrust * params.acceleration * tired * delta;

    this.speed *= Math.exp(-params.drag * delta);
    this.speed = THREE.MathUtils.clamp(
      this.speed,
      -maxSpeed * BOAT.reverseSpeedFactor,
      maxSpeed,
    );
    if (Math.abs(this.speed) < BOAT.stopSpeed && !hasInput) this.speed = 0;

    if (this.speed !== 0) this.advance(delta);

    if (this.oar.poseLock) return;

    if (hasInput) {
      this.idleTime = 0;
      this.player.playSeated('paddle');
    } else {
      this.idleTime += delta;
      if (this.idleTime >= BOAT.paddleStopDelay) {
        this.player.playSeated('sittingIdle');
      }
    }
  }

  private advance(delta: number): void {
    const yaw = this.group.rotation.y;
    const forward = this.forward.set(Math.sin(yaw), 0, Math.cos(yaw));
    const next = this.next
      .copy(this.group.position)
      .addScaledVector(forward, this.speed * delta);
    const probe = this.probe
      .copy(next)
      .addScaledVector(forward, this.hullHalfLength * Math.sign(this.speed));

    const ground = this.physics.castGround(
      probe,
      Boat.GROUND_RAY_REACH,
      this.groundHit,
    );
    const depth = ground.hit ? WATER.level - ground.point.y : Infinity;
    const from = this.regionAt(this.group.position.x, this.group.position.z);
    const to = this.regionAt(probe.x, probe.z);
    const crossesLockedBorder = from !== to && !this.isBorderOpen(from, to);
    if (depth < BOAT.minWaterDepth || crossesLockedBorder) {
      this.speed = 0;
    } else {
      this.group.position.x = next.x;
      this.group.position.z = next.z;
    }
  }

  private snapPlayerToSeat(): void {
    const seat = this.seatAnchor.getWorldPosition(this.seat);
    const offset = this.offset
      .fromArray(this.params.sitOffset)
      .applyQuaternion(this.group.quaternion);
    seat.add(offset);
    this.player.sit(seat, this.group.rotation.y + this.params.seatYawOffset);
  }

  private wantedOarPose(): OarPose {
    if (!this.isRiding) return 'rest';
    return this.player.clipName === 'paddle' ? 'paddle' : 'seated';
  }

  private syncBody(): void {
    const centre = this.centre
      .copy(this.hullCentre)
      .applyQuaternion(this.group.quaternion)
      .add(this.group.position);
    this.body.body.setNextKinematicTranslation(centre);
    this.body.body.setNextKinematicRotation(this.group.quaternion);
  }

  private setPlacement(
    save: BoatSave | null,
    isRegionUnlocked: BoatSetup['isRegionUnlocked'],
  ): void {
    const isCurrentSpawn = save?.spawn === Boat.spawnKey();
    const isReachable =
      save !== null && isRegionUnlocked(this.regionAt(save.x, save.z));
    const saved = isCurrentSpawn && isReachable ? save : null;
    this.group.scale.setScalar(BOAT.scale);
    this.placeAtHome();
    if (!saved) return;
    this.pendingBoard = saved.inBoat;
    this.group.position.x = saved.x;
    this.group.position.z = saved.z;
    if (Number.isFinite(saved.yaw)) this.group.rotation.y = saved.yaw;
  }

  private placeAtHome(): void {
    const [x, z] = BOAT.position;
    this.group.position.set(x, WATER.level + BOAT.floatOffset, z);
    this.group.rotation.y = BOAT.startYaw;
  }

  private setModel(): void {
    this.seatAnchor.traverse((child) => {
      if (child instanceof THREE.Mesh) child.visible = false;
    });
    this.hull.traverse((child) => {
      if (child instanceof THREE.Mesh && child.visible) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }

  private createBody(halfSize: THREE.Vector3): InterpolatedBody {
    const centre = this.centre
      .copy(this.hullCentre)
      .applyQuaternion(this.group.quaternion)
      .add(this.group.position);
    const body = this.physics.addBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
        centre.x,
        centre.y,
        centre.z,
      ),
    );
    if (!body || !this.physics.world) {
      throw new Error('The boat needs a loaded physics world');
    }
    this.physics.world.createCollider(
      RAPIER.ColliderDesc.cuboid(
        halfSize.x,
        halfSize.y,
        halfSize.z,
      ).setFriction(BOAT.hullFriction),
      body.body,
    );
    return body;
  }

  private static spawnKey(): string {
    return BOAT.position.join(',');
  }

  private static defaultParams(): BoatParams {
    return {
      acceleration: BOAT.acceleration,
      maxSpeed: BOAT.maxSpeed,
      drag: BOAT.drag,
      turnRate: BOAT.turnRate,
      sitOffset: [BOAT.sitOffset[0], BOAT.sitOffset[1], BOAT.sitOffset[2]],
      seatYawOffset: BOAT.seatYawOffset,
    };
  }
}
