import * as THREE from 'three';
import { BEES, HIVE_MOOD, HIVE_STATE } from '../../../Config/bees';
import { DAY_NIGHT } from '../../../Config/dayNight';
import type { ArrowKind } from '../../../Types/archery';
import type {
  BeesEvents,
  BeesParams,
  BeesSetup,
  Hive,
} from '../../../Types/bees';
import type { ItemSpot } from '../../../Types/pickups';
import type { Season } from '../../../Types/seasons';
import type { SwordBlow } from '../../../Types/sword';
import type { FoeSpot } from '../../../Types/wolves';
import EventEmitter from '../../Core/EventEmitter';
import SwarmBars from '../Animals/SwarmBars';
import type Player from '../Player/Player';
import Beehives from './Beehives';
import BeeSwarm from './BeeSwarm';
import HiveLanding from './HiveLanding';

export default class Bees {
  private readonly player: Player;
  private readonly chest: THREE.Vector3;
  private stingWait: number;
  private isOutside: boolean;

  public readonly events: EventEmitter<BeesEvents>;
  public readonly params: BeesParams;
  public readonly group: THREE.Group;
  public readonly hives: Beehives;
  public readonly swarm: BeeSwarm;
  public readonly bars: SwarmBars;

  public constructor(setup: BeesSetup) {
    this.player = setup.player;
    this.chest = new THREE.Vector3();
    this.stingWait = 0;
    this.isOutside = true;
    this.events = new EventEmitter();
    this.params = Bees.defaultParams();
    this.hives = new Beehives(
      setup.placement,
      setup.hive,
      new HiveLanding(setup.heightField, setup.trees),
      this.onHiveShot,
      this.onHiveLanded,
    );
    this.swarm = new BeeSwarm(
      setup.bee,
      this.hives.hives,
      this.params,
      setup.heightField,
      this.onBeeShot,
    );
    this.group = new THREE.Group();
    this.group.add(this.hives.hiveMesh, this.swarm.mesh);
    setup.scene.add(this.group);
    this.bars = new SwarmBars(setup.scene);
  }

  public get hiveCount(): number {
    return this.hives.hives.length;
  }

  public get wholeHives(): number {
    return this.hives.wholeCount;
  }

  public get aliveBees(): number {
    return this.swarm.aliveTotal;
  }

  public get angryHives(): number {
    return this.hives.hives.filter((hive) => hive.mood === HIVE_MOOD.angry)
      .length;
  }

  public get canPickUp(): boolean {
    return this.hives.canPickUp(this.player.position);
  }

  public nearestItem(within: number): ItemSpot | null {
    return this.hives.nearestItem(this.player.position, within);
  }

  public tryPickUp(): boolean {
    if (!this.hives.tryPickUp(this.player.position)) return false;
    this.events.emit(
      'honeyPicked',
      Math.random() < BEES.honey.bonusChance ? 2 : 1,
    );
    return true;
  }

  public slash(blow: SwordBlow): boolean {
    let isCut = false;
    for (const hive of this.hives.hives) {
      if (!this.swarm.slash(hive.index, blow)) continue;
      this.anger(hive);
      isCut = true;
    }
    return isCut;
  }

  public foeFor(
    from: THREE.Vector3,
    within: number,
    keep: number,
    last: FoeSpot | null,
  ): THREE.Vector3 | null {
    return this.swarm.foeFor(from, within, keep, last);
  }

  public forEachLoose(visit: (position: THREE.Vector3Like) => void): void {
    this.swarm.forEachLive((bee, position) => {
      const hive = this.hives.hives[this.swarm.hiveOf(bee)];
      if (!hive) return;
      const isBroken = hive.clock.state === HIVE_STATE.broken;
      if (isBroken || hive.mood === HIVE_MOOD.angry) visit(position);
    });
  }

  public hideHealthBars(): void {
    this.bars.hide();
  }

  public angerNearest(): void {
    const feet = this.player.position;
    let nearest: Hive | null = null;
    for (const hive of this.hives.hives) {
      if (
        !nearest ||
        hive.anchor.distanceToSquared(feet) <
          nearest.anchor.distanceToSquared(feet)
      ) {
        nearest = hive;
      }
    }
    if (nearest) this.anger(nearest);
  }

  public regrowAll(): void {
    for (const hive of this.hives.hives) {
      this.hives.regrow(hive.index);
      this.swarm.respawn(hive.index);
      hive.emptyTime = -1;
    }
  }

  public resetParams(): void {
    Object.assign(this.params, Bees.defaultParams());
  }

  public update(delta: number, hour: number, season: Season): void {
    const feet = this.player.position;
    this.isOutside = Bees.outsideAt(hour, season);
    this.chest.copy(feet);
    this.chest.y += BEES.chestHeight;
    const isDowned = this.player.hearts <= 0;
    for (const hive of this.hives.hives) {
      const flat = Math.hypot(feet.x - hive.anchor.x, feet.z - hive.anchor.z);
      hive.isActive = flat < BEES.activeRadius;
      const hasBees = this.swarm.aliveCount(hive.index) > 0;
      this.updateRegrow(hive, flat, hasBees, delta);
      if (!hive.isActive || !hasBees || isDowned) {
        Bees.calm(hive);
        continue;
      }
      this.updateMood(hive, flat, delta);
    }
    this.stingWait = Math.max(0, this.stingWait - delta);
    const stung = this.swarm.update(
      delta,
      this.chest,
      this.player.isSwimming,
      this.isOutside,
      this.stingWait === 0 && !isDowned && !this.isInyoSafe,
    );
    if (stung) {
      this.stingWait = this.params.stingCooldown;
      this.events.emit('sting', this.params.stingDamage);
    }
    this.hives.update(delta);
    this.updateBars(delta);
  }

  public destroy(): void {
    this.group.removeFromParent();
    this.hives.destroy();
    this.swarm.destroy();
    this.bars.destroy();
    this.events.destroy();
  }

  private get isInyoSafe(): boolean {
    const { player } = this;
    return player.isSwimming || player.isInBoat || player.isGliding;
  }

  private updateBars(delta: number): void {
    for (const { index, mood } of this.hives.hives) {
      if (!this.swarm.isShown(index)) continue;
      this.bars.show(
        {
          id: index,
          live: this.swarm.liveSpots(index),
          size: BEES.perHive,
          hasNoticed: mood !== HIVE_MOOD.calm,
        },
        delta,
      );
    }
    this.bars.update(delta);
  }

  private updateMood(hive: Hive, flat: number, delta: number): void {
    const { params } = this;
    if (hive.mood === HIVE_MOOD.angry) {
      hive.angerTime += delta * (this.isInyoSafe ? BEES.safeGiveUpRate : 1);
      if (
        hive.angerTime >= params.giveUpTime ||
        flat >= params.giveUpDistance
      ) {
        Bees.calm(hive);
      }
      return;
    }
    if (!this.isOutside || flat > params.alertRadius) {
      Bees.calm(hive);
      return;
    }
    hive.mood = HIVE_MOOD.alert;
    if (flat < params.attackRadius && !this.isInyoSafe) this.anger(hive);
  }

  private updateRegrow(
    hive: Hive,
    flat: number,
    hasBees: boolean,
    delta: number,
  ): void {
    if (hive.clock.state === HIVE_STATE.hanging && hasBees) {
      hive.emptyTime = -1;
      return;
    }
    hive.emptyTime = Math.max(0, hive.emptyTime) + delta;
    if (
      hive.emptyTime < BEES.hive.regrowTime ||
      flat <= BEES.hive.regrowDistance
    ) {
      return;
    }
    this.hives.regrow(hive.index);
    this.swarm.respawn(hive.index);
    hive.emptyTime = -1;
  }

  private anger(hive: Hive): void {
    if (!this.isOutside || this.swarm.aliveCount(hive.index) === 0) return;
    hive.mood = HIVE_MOOD.angry;
    hive.angerTime = 0;
  }

  private burnHive(hive: number): void {
    const bees = this.swarm.liveIn(hive);
    this.swarm.killHive(hive);
    for (const bee of bees) this.events.emit('burnt', bee);
  }

  private readonly onHiveShot = (index: number, kind: ArrowKind): void => {
    const hive = this.hives.hives[index];
    if (!hive) return;
    this.hives.drop(index);
    if (kind === 'fire') this.burnHive(index);
    else this.anger(hive);
  };

  private readonly onHiveLanded = (hive: Hive): void => {
    this.events.emit('hiveLanded', hive.position);
  };

  private readonly onBeeShot = (bee: number, kind: ArrowKind): void => {
    const hive = this.hives.hives[this.swarm.hiveOf(bee)];
    if (!hive) return;
    if (kind === 'fire') this.burnHive(hive.index);
    else this.swarm.killNearest(bee, BEES.arrowKills[kind]);
    this.anger(hive);
  };

  private static calm(hive: Hive): void {
    hive.mood = HIVE_MOOD.calm;
    hive.angerTime = 0;
  }

  private static outsideAt(hour: number, season: Season): boolean {
    return (
      season !== 'winter' &&
      hour >= DAY_NIGHT.dawnEnd &&
      hour < DAY_NIGHT.duskEnd
    );
  }

  private static defaultParams(): BeesParams {
    return {
      alertRadius: BEES.alertRadius,
      attackRadius: BEES.attackRadius,
      chaseSpeed: BEES.chaseSpeed,
      stingDamage: BEES.stingDamage,
      stingCooldown: BEES.stingCooldown,
      giveUpTime: BEES.giveUpTime,
      giveUpDistance: BEES.giveUpDistance,
    };
  }
}
