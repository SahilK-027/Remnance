import * as THREE from 'three';
import { SWARM_STATE } from '../../../Config/bats';
import type { Bat, Swarm } from '../../../Types/bats';
import type {
  BatGuardConfig,
  BirdDive,
  BirdTarget,
  RevaEvents,
  RevaGuardSetup,
} from '../../../Types/pets';
import type EventEmitter from '../../Core/EventEmitter';
import type Bats from '../Bats/Bats';
import type BirdFlight from './BirdFlight';
import type FlightBounds from './FlightBounds';

type DivePhase = 'stoop' | 'recover';

export default class RevaGuard {
  private readonly config: BatGuardConfig;
  private readonly flight: BirdFlight;
  private readonly player: BirdTarget;
  private readonly bounds: FlightBounds;
  private readonly bats: Bats;
  private readonly events: EventEmitter<RevaEvents>;
  private readonly recoverSpeed: number;
  private readonly baseLeash: number;
  private readonly dive: BirdDive;
  private readonly talons: THREE.Vector3;
  private readonly decoy: THREE.Vector3; // under her, so a charge aimed at a body meets her
  private swarm: Swarm | null;
  private prey: Bat | null;
  private phase: DivePhase | null;
  private phaseTime: number;
  private diveLimit: number;
  private closest: number;
  private reach: number; // from her talons to the bat
  private cooldown: number;
  private calmTime: number;
  private sinceFight: number;
  private side: number; // 1 Inyo's right, -1 her left, kept through a pull-out
  private lured: Swarm | null; // hunts Reva in place of Inyo
  private drawn: Swarm | null; // had its turn on her in this fight
  private lureTime: number;
  private turn: number; // 1 or -1 round Inyo

  public constructor(setup: RevaGuardSetup) {
    this.config = setup.config;
    this.flight = setup.flight;
    this.player = setup.player;
    this.bounds = setup.bounds;
    this.bats = setup.bats;
    this.events = setup.events;
    this.recoverSpeed = setup.recoverSpeed;
    this.baseLeash = setup.flight.leash;
    this.dive = {
      target: new THREE.Vector3(),
      speed: 0,
      acceleration: 0,
      response: 0,
    };
    this.talons = new THREE.Vector3();
    this.decoy = new THREE.Vector3();
    this.swarm = null;
    this.prey = null;
    this.phase = null;
    this.phaseTime = 0;
    this.diveLimit = 0;
    this.closest = Infinity;
    this.reach = Infinity;
    this.cooldown = 0;
    this.calmTime = 0;
    this.sinceFight = Infinity;
    this.side = 1;
    this.lured = null;
    this.drawn = null;
    this.lureTime = 0;
    this.turn = 1;
  }

  public get isStooping(): boolean {
    return this.phase === 'stoop';
  }

  public get secondsToStrike(): number {
    if (this.phase !== 'stoop') return Infinity;
    const { diveSpeed, strikeAt } = this.config;
    const speed = Math.max(this.flight.velocity.length(), diveSpeed / 2);
    return Math.max(0, this.reach - strikeAt) / speed;
  }

  public stop(): void {
    this.letGo();
    this.endEncounter();
    this.drawn = null;
    this.cooldown = 0;
    this.flight.dive = null;
  }

  public update(delta: number): void {
    const config = this.config;
    const feet = this.player.position;
    this.cooldown -= delta;
    if (this.drawn && this.drawn.clock.state !== SWARM_STATE.attack)
      this.drawn = null;
    const swarm = this.player.isGliding
      ? null
      : this.bats.guardTarget(feet, config.radius);
    this.sinceFight = swarm ? 0 : this.sinceFight + delta;
    if (swarm) this.calmTime = 0;
    else if ((this.calmTime += delta) > config.calm) this.endEncounter();
    if (swarm && swarm !== this.swarm) {
      this.endEncounter();
      this.swarm = swarm;
    }

    if (this.phase) this.updateDive(delta);
    else if (swarm && this.cooldown <= 0) this.tryDive(swarm, feet);
    if (this.lured) this.lead(this.lured, delta);

    this.flight.dive = this.phase || this.lured ? this.dive : null;
    const isFighting =
      this.phase !== null ||
      this.swarm !== null ||
      this.sinceFight < config.fightMemory;
    this.flight.isGuarding = isFighting;
    this.flight.leash = isFighting ? config.fightLeash : this.baseLeash;
  }

  private lure(swarm: Swarm): void {
    const { speed, acceleration, response } = this.config.lure;
    this.phase = null;
    this.lured = swarm;
    this.drawn = swarm;
    this.lureTime = 0;
    this.turn = Math.random() < 0.5 ? -1 : 1;
    this.dive.speed = speed;
    this.dive.acceleration = acceleration;
    this.dive.response = response;
    this.placeDecoy(swarm);
  }

  private lead(swarm: Swarm, delta: number): void {
    const { time, radius, height, ahead } = this.config.lure;
    this.lureTime += delta;
    if (
      swarm.clock.state !== SWARM_STATE.attack ||
      this.player.isGliding ||
      this.lureTime >= time
    ) {
      this.letGo();
      return;
    }
    const { x, y, z } = this.player.position;
    const { position } = this.flight;
    const angle =
      Math.atan2(position.x - x, position.z - z) + this.turn * ahead;
    this.dive.target.set(
      x + Math.sin(angle) * radius,
      y + height,
      z + Math.cos(angle) * radius,
    );
    this.bounds.lift(this.dive.target);
    this.placeDecoy(swarm);
  }

  private placeDecoy(swarm: Swarm): void {
    this.decoy.copy(this.flight.position);
    this.decoy.y -= this.config.lure.body;
    swarm.decoy = this.decoy;
  }

  private letGo(): void {
    if (this.lured) this.lured.decoy = null;
    this.lured = null;
  }

  private tryDive(swarm: Swarm, feet: THREE.Vector3): void {
    const config = this.config;
    if (swarm === this.drawn) return;
    if (swarm.centre.distanceTo(feet) > config.lure.near) return;
    const prey = this.bats.preyFor(swarm, this.flight.position);
    if (!prey) return;
    this.prey = prey;
    this.phase = 'stoop';
    this.phaseTime = 0;
    this.closest = Infinity;
    this.diveLimit =
      config.maxDive +
      (config.diveSlack * this.flight.position.distanceTo(prey.position)) /
        config.diveSpeed;
    this.dive.speed = config.diveSpeed;
    this.dive.acceleration = config.diveAcceleration;
    this.dive.response = config.diveResponse;
    this.aimAt(prey);
    this.events.emit('dove');
  }

  private updateDive(delta: number): void {
    const config = this.config;
    this.phaseTime += delta;
    if (this.phase === 'recover') {
      this.placeBeside();
      const isBack =
        this.flight.position.distanceTo(this.dive.target) < config.recoverReach;
      if (isBack || this.phaseTime > config.recoverTime) this.phase = null;
      return;
    }
    const swarm = this.swarm;
    if (swarm?.clock.state !== SWARM_STATE.attack) {
      this.recover(config.retryAfter);
      return;
    }
    if (!this.prey || !this.bats.isStrikable(this.prey))
      this.prey = this.bats.preyFor(swarm, this.flight.position);
    const prey = this.prey;
    if (!prey) {
      this.recover(config.retryAfter);
      return;
    }
    const distance = this.aimAt(prey);
    const hasPassed =
      this.closest < config.strikePass &&
      distance > this.closest + config.passMargin;
    this.closest = Math.min(this.closest, distance);
    if (distance < config.strikeAt || hasPassed) {
      const isLured = this.bats.knock(swarm, prey, this.flight.velocity);
      if (isLured) this.lure(swarm);
      else this.recover(config.retryAfter);
      this.events.emit('struck', isLured);
      return;
    }
    if (this.phaseTime > this.diveLimit) this.recover(config.retryAfter);
  }

  private recover(cooldown: number): void {
    this.phase = 'recover';
    this.phaseTime = 0;
    this.cooldown = cooldown;
    const feet = this.player.position;
    const position = this.flight.position;
    const facing = this.player.facing;
    const across =
      (position.x - feet.x) * Math.cos(facing) -
      (position.z - feet.z) * Math.sin(facing);
    this.side = across >= 0 ? 1 : -1;
    this.placeBeside();
  }

  private aimAt(prey: Bat): number {
    const config = this.config;
    this.talons.copy(this.flight.position);
    this.talons.y -= config.talonDrop;
    const distance = this.talons.distanceTo(prey.position);
    this.reach = distance;
    const lead = Math.min(config.leadMax, distance / config.diveSpeed);
    const target = this.dive.target;
    target.copy(prey.position).addScaledVector(prey.velocity, lead);
    target.y += config.talonDrop;
    target.y = Math.min(target.y, this.player.position.y + config.diveCeiling);
    this.bounds.lift(target);
    return distance;
  }

  private placeBeside(): void {
    const config = this.config;
    const feet = this.player.position;
    const facing = this.player.facing;
    const rightX = Math.cos(facing) * this.side;
    const rightZ = -Math.sin(facing) * this.side;
    this.dive.target.set(
      feet.x + rightX * config.recoverSide,
      feet.y + config.recoverHeight,
      feet.z + rightZ * config.recoverSide,
    );
    this.bounds.lift(this.dive.target);
    const left = this.flight.position.distanceTo(this.dive.target);
    this.dive.speed =
      this.recoverSpeed * Math.min(1, left / config.recoverSlowFrom);
  }

  private endEncounter(): void {
    this.swarm = null;
    this.phase = null;
    this.prey = null;
  }
}
