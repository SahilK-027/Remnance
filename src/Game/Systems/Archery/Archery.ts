import * as THREE from 'three';
import { ARCHERY } from '../../../Config/archery';
import { PHYSICS } from '../../../Config/physics';
import type {
  AimSight,
  ArcheryEvents,
  ArcheryParams,
  ArcherySetup,
  ArrowBasin,
  ArrowBrush,
  ArrowKind,
  ArrowLanding,
  ArrowPath,
  ArrowPreviewKit,
  ArrowSplash,
  ArrowStrike,
  BloodHit,
  ChestHit,
  ChestRaycaster,
  ElementBurst,
  Huntable,
  TrunkHit,
  TrunkRaycaster,
  TrunkStrike,
} from '../../../Types/archery';
import type { BatEffects } from '../../../Types/bats';
import type { DayPreset } from '../../../Types/dayNight';
import type { RayHit } from '../../../Types/physics';
import EventEmitter from '../../Core/EventEmitter';
import Physics from '../../Core/Physics/Physics';
import type Player from '../../Entities/Player/Player';
import { solveLaunchVelocity } from '../../Utils/ballistics';
import type HeightField from '../../World/Terrain/HeightField';
import TreeTrunks from '../../World/Trees/TreeTrunks';
import AirTint from '../../World/WindLines/AirTint';
import ArcheryProps from './ArcheryProps';
import Arrows from './Arrows';
import ArrowVfx from './ArrowVfx';
import Huntables from './Huntables';
import NockEffect from './NockEffect';
import RangeRing from './RangeRing';

export default class Archery {
  private static readonly IDLE = -1; // timer value when nothing is pending

  private readonly scene: THREE.Scene;
  private readonly physics: Physics;
  private readonly heightField: HeightField;
  private readonly player: Player;
  private readonly props: ArcheryProps;
  private readonly vfx: ArrowVfx;
  private readonly huntables: Huntables;
  private readonly arrows: Arrows;
  private readonly nockEffect: NockEffect;
  private readonly airTint: AirTint;
  private readonly rayHit: RayHit;
  private readonly terrainHit: RayHit;
  private readonly trunkHit: TrunkHit;
  private readonly chestHit: ChestHit;
  private readonly trunks: TrunkRaycaster | null;
  private readonly rayOrigin: THREE.Vector3;
  private readonly rayDirection: THREE.Vector3;
  private readonly aimSight: AimSight;
  private readonly launchOrigin: THREE.Vector3;
  private readonly launchVelocity: THREE.Vector3;
  private rangeRing: RangeRing | null;
  private nockTimer: number;
  private releaseTimer: number;
  private redrawTimer: number;
  private pendingRedraw: boolean;
  private firePending: boolean; // shot queued for launch()
  private endAimAfterFire: boolean;
  private followTimer: number;
  private isCarried: boolean; // the bow and quiver are on her, in the boat only once she stands

  public readonly events: EventEmitter<ArcheryEvents>;
  public readonly params: ArcheryParams;
  public readonly unlockedKinds: Set<ArrowKind>; // the loadout's arrows, every kind until it is created
  public kind: ArrowKind;
  public readonly aimPoint: THREE.Vector3;
  public aimPointValid: boolean;
  public isActive: boolean;
  public isAiming: boolean;
  public isAimReady: boolean;
  public isPoseLocked: boolean; // debug: holds the drawn pose without the aim camera
  public drift: THREE.Vector3 | null;
  public fireGate: (() => boolean) | null; // refuses a shot when it returns false
  public aimPlane:
    | ((origin: THREE.Vector3, direction: THREE.Vector3) => number)
    | null; // extra surface the crosshair converges on, distance or -1

  public constructor(setup: ArcherySetup) {
    this.scene = setup.scene;
    this.physics = setup.physics;
    this.heightField = setup.heightField;
    this.player = setup.player;
    this.props = new ArcheryProps(
      {
        bow: setup.player.bone(ARCHERY.bones.bow),
        quiver: setup.player.bone(ARCHERY.bones.quiver),
        drawHand: setup.player.bone(ARCHERY.bones.drawHand),
        pinch: [
          setup.player.bone(ARCHERY.bones.pinch[0]),
          setup.player.bone(ARCHERY.bones.pinch[1]),
        ],
      },
      setup.bow,
      setup.quiver,
      setup.arrow.scene,
    );
    setup.player.fade.cover(this.props.bow);
    setup.player.fade.cover(this.props.quiver);
    this.vfx = new ArrowVfx(setup.scene, setup.skullTexture);
    this.huntables = new Huntables();
    this.arrows = new Arrows({
      scene: setup.scene,
      sound: setup.sound,
      physics: setup.physics,
      heightField: setup.heightField,
      playerBody: setup.player.rigidBody,
      trunks: setup.trunks,
      model: setup.arrow.scene,
      glowTextures: setup.glowTextures,
      vfx: this.vfx,
      huntables: this.huntables,
    });
    this.nockEffect = new NockEffect(
      this.props.nockArrow,
      this.arrows.previewKit,
    );
    this.airTint = new AirTint();
    this.rayHit = Physics.createRayHit();
    this.terrainHit = Physics.createRayHit();
    this.trunkHit = TreeTrunks.createHit();
    this.chestHit = { ...Physics.createRayHit(), part: null };
    this.trunks = setup.trunks;
    this.rayOrigin = new THREE.Vector3();
    this.rayDirection = new THREE.Vector3();
    this.aimSight = {
      origin: this.rayOrigin,
      direction: this.rayDirection,
      reach: 0,
    };
    this.launchOrigin = new THREE.Vector3();
    this.launchVelocity = new THREE.Vector3();
    this.rangeRing = null;
    this.nockTimer = Archery.IDLE;
    this.releaseTimer = Archery.IDLE;
    this.redrawTimer = Archery.IDLE;
    this.pendingRedraw = false;
    this.firePending = false;
    this.endAimAfterFire = false;
    this.followTimer = 0;
    this.isCarried = false;
    this.kind = ARCHERY.defaultKind;
    this.unlockedKinds = new Set(ARCHERY.kinds);
    this.events = new EventEmitter();
    this.drift = null;
    this.fireGate = null;
    this.aimPlane = null;
    this.params = { ...ARCHERY.params };
    this.aimPoint = new THREE.Vector3();
    this.aimPointValid = false;
    this.isActive = false;
    this.isAiming = false;
    this.isAimReady = false;
    this.isPoseLocked = false;

    this.props.park(this.scene);
    this.arrows.events.on('impact', this.forwardImpact);
    this.arrows.events.on('landed', this.forwardLanded);
    this.vfx.events.on('burst', this.forwardBurst);
    this.arrows.events.on('deflected', this.forwardDeflected);
    this.arrows.events.on('bled', this.forwardBled);
    this.arrows.events.on('brushed', this.forwardBrushed);
    this.arrows.events.on('flown', this.forwardFlown);
    this.arrows.events.on('struck', this.forwardStruck);
    this.arrows.events.on('trunkStruck', this.forwardTrunkStruck);
    this.arrows.events.on('splashed', this.forwardSplashed);
  }

  public get sight(): AimSight | null {
    if (!this.aimPointValid || !this.isAiming) return null;
    this.aimSight.reach = this.aimPoint.distanceTo(this.rayOrigin);
    return this.aimSight;
  }

  public get effects(): BatEffects {
    return this.vfx;
  }

  public get wantsAimCamera(): boolean {
    return (this.isAiming || this.followTimer > 0) && !this.isPoseLocked;
  }

  public get previewKit(): ArrowPreviewKit {
    return this.arrows.previewKit;
  }

  public get gear(): readonly THREE.Object3D[] {
    return [...this.props.props, this.arrows.drawn];
  }

  public get flyingCount(): number {
    return this.arrows.flying;
  }

  public get stuckCount(): number {
    return this.arrows.stuckCount;
  }

  public get range(): number {
    return (
      (this.params.launchSpeed * this.params.launchSpeed) / this.params.gravity
    );
  }

  public setWaterLevel(level: number): void {
    this.arrows.waterLevel = level;
  }

  public setBasin(basin: ArrowBasin): void {
    this.arrows.basin = basin;
  }

  public setChests(chests: ChestRaycaster): void {
    this.arrows.chests = chests;
  }

  public setKind(kind: ArrowKind): void {
    if (kind === this.kind || !this.unlockedKinds.has(kind)) return;
    this.kind = kind;
    this.events.emit('kindChanged', kind);
  }

  public toggle(): void {
    if (this.isActive) this.exit();
    else this.enter();
  }

  public putAway(): void {
    if (this.isActive) this.exit();
  }

  public setAimHeld(held: boolean): void {
    if (!this.isActive || this.isPoseLocked) return;
    if (this.player.isSwimming) {
      if (this.isAiming) this.endAim();
      return;
    }
    if (held && !this.isAiming) {
      if (!this.player.canAim) return;
      this.beginAim();
    } else if (!held && this.isAiming) {
      if (this.isAimReady && this.fire(false)) this.endAimAfterFire = true;
      else this.endAim();
    }
  }

  public release(): void {
    if (this.isActive && this.isAiming) this.fire(true);
  }

  public lower(): void {
    if (!this.isAiming) return;
    if (this.firePending) this.endAimAfterFire = true;
    else this.endAim();
  }

  public cancelAim(): void {
    if (this.isAiming) this.endAim();
    this.resetTimers();
  }

  public setPoseLock(locked: boolean): void {
    if (!this.isActive || locked === this.isPoseLocked) return;
    this.isPoseLocked = locked;
    if (locked) {
      this.isAiming = true;
      this.isAimReady = true;
      this.player.setAimFacingLock(false);
      this.player.setAiming(true);
      this.player.playDraw();
      this.startDraw();
    } else {
      this.isAiming = false;
      this.isAimReady = false;
      this.player.setAiming(false);
      this.player.setAimFacingLock(true);
      this.props.seatBow(false);
      this.nockTimer = Archery.IDLE;
      this.props.showNock(false);
      this.props.stopStretch();
    }
  }

  public addHuntable(huntable: Huntable): void {
    this.huntables.add(huntable);
  }

  public removeHuntable(huntable: Huntable): void {
    this.huntables.remove(huntable);
  }

  public applyRestTransforms(): void {
    this.props.applyRestTransforms();
    this.props.seatBow(this.isAiming);
  }

  public showAxes(show: boolean): void {
    this.props.showAxes(show);
  }

  public showRangeRing(show: boolean): void {
    if (show && !this.rangeRing) {
      this.rangeRing = new RangeRing();
      this.scene.add(this.rangeRing.line);
    } else if (!show && this.rangeRing) {
      this.rangeRing.destroy();
      this.rangeRing = null;
    }
  }

  public clearArrows(): void {
    this.arrows.clear();
    this.vfx.clear();
  }

  public reset(): void {
    this.setPoseLock(false);
    Object.assign(this.params, ARCHERY.params);
    this.applyRestTransforms();
    this.showAxes(false);
    this.showRangeRing(false);
    this.setKind(ARCHERY.defaultKind);
  }

  public transformsLog(): string {
    const format = (name: string, object: THREE.Object3D): string => {
      const round = (value: number): number => Math.round(value * 1000) / 1000;
      const { position, rotation, scale } = object;
      return `${name}: { position: [${String(round(position.x))}, ${String(round(position.y))}, ${String(round(position.z))}], rotation: [${String(round(rotation.x))}, ${String(round(rotation.y))}, ${String(round(rotation.z))}], scale: ${String(round(scale.x))} },`;
    };
    return [
      format(this.isAiming ? 'bowAim' : 'bow', this.props.bow),
      format('quiver', this.props.quiver),
      format('nockArrow', this.props.nockArrow),
    ].join('\n');
  }

  public propTransforms(): Readonly<Record<string, THREE.Object3D>> {
    return {
      bow: this.props.bow,
      quiver: this.props.quiver,
      nockArrow: this.props.nockArrow,
    };
  }

  public writePoisonZones(
    centers: readonly THREE.Vector4[],
    strengths: Float32Array,
  ): number {
    return this.vfx.writePoisonZones(centers, strengths);
  }

  public updateAimPoint(camera: THREE.Camera): void {
    this.aimPointValid = this.isActive && this.isAiming;
    if (this.aimPointValid) this.computeAimPoint(camera);
  }

  public launch(camera: THREE.Camera): void {
    if (!this.isActive) {
      this.firePending = false;
      return;
    }
    if (!this.firePending) return;
    this.firePending = false;
    this.computeLaunch(camera);
    this.arrows.launch(this.launchOrigin, this.launchVelocity, this.kind);
    this.props.showNock(false);
    if (this.endAimAfterFire) {
      this.endAimAfterFire = false;
      this.endAim();
      this.followTimer = ARCHERY.shotFollow;
    }
  }

  public viewFrom(cameraPosition: THREE.Vector3): void {
    this.arrows.viewFrom(cameraPosition);
    this.nockEffect.viewFrom(this.kind, cameraPosition);
  }

  public update(
    delta: number,
    cameraPosition: THREE.Vector3,
    preset: DayPreset | null, // null in a shrine hall
    wetness: number,
  ): void {
    this.carryProps();
    this.props.update(delta);
    this.followTimer = Math.max(0, this.followTimer - delta);
    if (
      this.isAiming &&
      !this.isAimReady &&
      this.releaseTimer < 0 &&
      this.redrawTimer < 0 &&
      this.player.isDrawComplete
    ) {
      this.isAimReady = true;
    }
    this.updateTimers(delta);
    this.airTint.update(preset, wetness);
    this.arrows.setAirTint(this.airTint.color, this.airTint.opacity);
    this.arrows.update(delta, this.params, cameraPosition, this.drift);
    this.nockEffect.update(delta, this.kind, cameraPosition);
    this.vfx.update(delta);
    this.rangeRing?.update(this.player.position, this.range, this.heightField);
  }

  public destroy(): void {
    this.showRangeRing(false);
    this.arrows.events.off('impact', this.forwardImpact);
    this.arrows.events.off('landed', this.forwardLanded);
    this.vfx.events.off('burst', this.forwardBurst);
    this.arrows.events.off('deflected', this.forwardDeflected);
    this.arrows.events.off('bled', this.forwardBled);
    this.arrows.events.off('brushed', this.forwardBrushed);
    this.arrows.events.off('flown', this.forwardFlown);
    this.arrows.events.off('struck', this.forwardStruck);
    this.arrows.events.off('trunkStruck', this.forwardTrunkStruck);
    this.arrows.events.off('splashed', this.forwardSplashed);
    this.nockEffect.destroy();
    this.arrows.destroy();
    this.vfx.destroy();
    this.props.destroy();
    this.events.destroy();
  }

  private enter(): void {
    this.isActive = true;
    this.player.setArcheryMode(this.params);
    this.carryProps();
  }

  private exit(): void {
    this.setPoseLock(false);
    if (this.isAiming) this.endAim();
    this.resetTimers();
    this.isActive = false;
    this.player.setArcheryMode(null);
    this.carryProps();
  }

  private carryProps(): void {
    const isCarried = this.player.isBowInHand;
    if (isCarried === this.isCarried) return;
    this.isCarried = isCarried;
    if (!isCarried) {
      this.props.detach(this.scene);
      return;
    }
    this.props.attach();
    this.props.seatBow(this.isAiming);
  }

  private beginAim(): void {
    this.followTimer = 0;
    this.isAiming = true;
    this.isAimReady = false;
    this.player.setAiming(true);
    this.player.playDraw();
    this.startDraw();
  }

  private endAim(): void {
    this.isAiming = false;
    this.isAimReady = false;
    this.player.setAiming(false);
    this.player.cancelDraw();
    this.props.seatBow(false);
    this.nockTimer = Archery.IDLE;
    this.props.showNock(false);
    if (this.releaseTimer < 0) this.props.stopStretch();
  }

  private startDraw(): void {
    this.props.seatBow(true);
    this.props.showNock(false);
    this.nockTimer = ARCHERY.nockShowDelay;
    this.playStretch();
  }

  private playStretch(): void {
    this.releaseTimer = Archery.IDLE;
    this.props.playStretch();
  }

  private fire(redraw: boolean): boolean {
    if (!this.isAiming || !this.isAimReady) return false;
    if (this.fireGate && !this.fireGate()) return false;
    this.events.emit('fired', this.kind);
    this.firePending = true;
    this.player.playRecoil();
    this.nockTimer = Archery.IDLE;
    this.isAimReady = false;
    this.releaseTimer = 0;
    this.pendingRedraw = redraw;
    return true;
  }

  private updateTimers(delta: number): void {
    if (this.nockTimer >= 0) {
      this.nockTimer -= delta;
      if (this.nockTimer < 0) this.props.showNock(true);
    }
    if (this.releaseTimer >= 0) {
      this.releaseTimer -= delta;
      if (this.releaseTimer < 0) this.loose();
    }
    if (this.redrawTimer >= 0) {
      this.redrawTimer -= delta;
      if (this.redrawTimer < 0) this.redraw();
    }
  }

  private resetTimers(): void {
    this.nockTimer = Archery.IDLE;
    this.releaseTimer = Archery.IDLE;
    this.redrawTimer = Archery.IDLE;
    this.pendingRedraw = false;
    this.firePending = false;
    this.endAimAfterFire = false;
    this.followTimer = 0;
  }

  private loose(): void {
    this.props.playRelease();
    if (this.pendingRedraw && this.isAiming) {
      this.props.showNock(false);
      this.redrawTimer = this.props.releaseDuration;
    }
    this.pendingRedraw = false;
  }

  private redraw(): void {
    if (!this.isAiming) return;
    this.player.playDraw();
    this.playStretch();
    this.props.showNock(false);
    this.nockTimer = ARCHERY.nockShowDelay;
  }

  private computeAimPoint(camera: THREE.Camera): void {
    const origin = camera.getWorldPosition(this.rayOrigin);
    const direction = camera.getWorldDirection(this.rayDirection);
    const range = ARCHERY.aimConvergeMaxRange;
    const player = this.player.position;
    const alongToPlayer =
      (player.x - origin.x) * direction.x +
      (player.y - origin.y) * direction.y +
      (player.z - origin.z) * direction.z;
    const minDistance = Math.max(0, alongToPlayer) + ARCHERY.playerClearance;

    let hitDistance = Infinity;
    const ray = this.physics.castRay(
      origin,
      direction,
      range,
      this.rayHit,
      this.player.rigidBody,
      PHYSICS.groups.arrows,
    );
    if (ray.hit && ray.distance > minDistance) {
      hitDistance = ray.distance;
      this.aimPoint.copy(ray.point);
    }
    const terrain = this.heightField.raymarch(
      origin,
      direction,
      range,
      this.terrainHit,
    );
    if (
      terrain.hit &&
      terrain.distance > minDistance &&
      terrain.distance < hitDistance
    ) {
      hitDistance = terrain.distance;
      this.aimPoint.copy(terrain.point);
    }
    const trunk = this.trunks?.raycastTrunks(
      origin,
      direction,
      range,
      this.trunkHit,
    );
    if (
      trunk?.hit &&
      trunk.distance > minDistance &&
      trunk.distance < hitDistance
    ) {
      hitDistance = trunk.distance;
      this.aimPoint.copy(trunk.point);
    }
    const chest = this.arrows.chests?.raycast(
      origin,
      direction,
      range,
      this.chestHit,
    );
    if (
      chest?.hit &&
      chest.distance > minDistance &&
      chest.distance < hitDistance
    ) {
      hitDistance = chest.distance;
      this.aimPoint.copy(chest.point);
    }
    const hunt = this.huntables.hit;
    if (
      this.huntables.raycast(origin, direction, range) &&
      hunt.distance > minDistance &&
      hunt.distance < hitDistance
    ) {
      hitDistance = hunt.distance;
      this.aimPoint.copy(hunt.point);
    } else {
      const lead = this.huntables.leadDistance(origin, direction);
      if (lead > minDistance && lead < hitDistance) {
        hitDistance = lead;
        this.aimPoint.copy(origin).addScaledVector(direction, lead);
      }
    }
    const plane = this.aimPlane?.(origin, direction) ?? -1;
    if (plane > minDistance && plane < hitDistance) {
      hitDistance = plane;
      this.aimPoint.copy(origin).addScaledVector(direction, plane);
    }
    if (hitDistance === Infinity) {
      this.aimPoint.copy(origin).addScaledVector(direction, range);
    }
  }

  private computeLaunch(camera: THREE.Camera): void {
    const origin = this.props.nockArrow.getWorldPosition(this.launchOrigin);
    if (!this.aimPointValid) this.computeAimPoint(camera);

    const cameraOrigin = camera.getWorldPosition(this.rayOrigin);
    const direction = camera.getWorldDirection(this.rayDirection);
    const ahead = this.aimPoint.dot(direction) - origin.dot(direction);
    if (ahead < ARCHERY.minLaunchAhead) {
      const bowDistance = origin.dot(direction) - cameraOrigin.dot(direction);
      this.aimPoint
        .copy(cameraOrigin)
        .addScaledVector(direction, Math.max(bowDistance + 2, 2));
    }

    const { launchSpeed, gravity } = this.params;
    if (
      !solveLaunchVelocity(
        origin,
        this.aimPoint,
        launchSpeed,
        gravity,
        this.launchVelocity,
      )
    ) {
      this.launchVelocity
        .copy(this.aimPoint)
        .sub(origin)
        .normalize()
        .multiplyScalar(launchSpeed);
    }
  }

  private readonly forwardImpact = (landing: ArrowLanding): void => {
    this.events.emit('impact', landing);
  };

  private readonly forwardLanded = (landing: ArrowBrush): void => {
    this.events.emit('landed', landing);
  };

  private readonly forwardBurst = (burst: ElementBurst): void => {
    this.events.emit('burst', burst);
  };

  private readonly forwardDeflected = (
    hit: ArcheryEvents['deflected'],
  ): void => {
    this.events.emit('deflected', hit);
  };

  private readonly forwardBled = (hit: BloodHit): void => {
    this.events.emit('bled', hit);
  };

  private readonly forwardBrushed = (brush: ArrowBrush): void => {
    this.events.emit('brushed', brush);
  };

  private readonly forwardFlown = (path: ArrowPath): void => {
    this.events.emit('flown', path);
  };

  private readonly forwardSplashed = (splash: ArrowSplash): void => {
    this.events.emit('splashed', splash);
  };

  private readonly forwardStruck = (strike: ArrowStrike): void => {
    this.events.emit('struck', strike);
  };

  private readonly forwardTrunkStruck = (strike: TrunkStrike): void => {
    this.events.emit('trunkStruck', strike);
  };
}
