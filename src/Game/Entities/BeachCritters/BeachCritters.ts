import * as THREE from 'three';
import { BEACH_CRITTERS } from '../../../Config/beachCritters';
import type {
  BeachCrittersSetup,
  Critter,
  CritterEvents,
} from '../../../Types/beachCritters';
import EventEmitter from '../../Core/EventEmitter';
import PlayerFear from '../Animals/PlayerFear';
import CritterKind from './CritterKind';
import CritterMotion from './CritterMotion';

export default class BeachCritters {
  private static readonly MAX_DELTA = 0.1; // s

  private readonly fear: PlayerFear;
  private warm: { kind: CritterKind; critter: Critter }[]; // shown through the startup compile, hidden on the first frame
  private frame: number;

  public readonly root: THREE.Group;
  public readonly crabs: CritterKind;
  public readonly turtles: CritterKind;
  public readonly events: EventEmitter<CritterEvents>;

  public constructor(setup: BeachCrittersSetup) {
    this.root = new THREE.Group();
    this.root.name = 'BeachCritters';
    this.fear = new PlayerFear();
    this.frame = 0;
    this.events = new EventEmitter();
    const { placement } = setup;
    const { fieldCount } = placement;
    const motion = new CritterMotion(
      setup.heightField,
      placement.types[2] ?? new Float32Array(),
      fieldCount,
    );
    const kind = {
      root: this.root,
      heightField: setup.heightField,
      fieldCount,
      snowLift: setup.snowLift,
    };
    this.crabs = new CritterKind(
      {
        ...kind,
        name: 'crab',
        rows: placement.types[0] ?? new Float32Array(),
        model: setup.crab,
        config: BEACH_CRITTERS.crab,
      },
      motion,
    );
    this.turtles = new CritterKind(
      {
        ...kind,
        name: 'turtle',
        rows: placement.types[1] ?? new Float32Array(),
        model: setup.turtle,
        config: BEACH_CRITTERS.turtle,
      },
      motion,
    );
    this.warm = [];
    for (const one of this.kinds) {
      one.restoreCooldowns(setup.cooldowns);
      const critter = one.firstShown();
      if (!critter) continue;
      one.show(critter, true);
      this.warm.push({ kind: one, critter });
    }
    setup.scene.add(this.root);
  }

  public get kinds(): readonly CritterKind[] {
    return [this.crabs, this.turtles];
  }

  public get cooldowns(): Record<string, number> {
    const saved: Record<string, number> = {};
    this.crabs.saveCooldowns(saved);
    this.turtles.saveCooldowns(saved);
    return saved;
  }

  public tryCollect(feet: THREE.Vector3): boolean {
    let best: CritterKind | null = null;
    let bestCritter: Critter | null = null;
    let bestDistance = Infinity;
    for (const one of this.kinds) {
      const { critter, distance } = one.nearestCorpse(feet);
      if (!critter || distance > bestDistance) continue;
      best = one;
      bestCritter = critter;
      bestDistance = distance;
    }
    if (!best || !bestCritter) return false;
    best.collect(bestCritter);
    this.events.emit('caught', best.name);
    return true;
  }

  public respawnAll(): void {
    for (const one of this.kinds) one.respawnAll();
  }

  public update(delta: number, feet: THREE.Vector3): void {
    const step = Math.min(delta, BeachCritters.MAX_DELTA);
    this.frame++;
    for (const { kind, critter } of this.warm) {
      if (!critter.isActive) kind.show(critter, false);
    }
    this.warm = [];
    this.fear.update(step, feet);
    for (const one of this.kinds) {
      one.fearRadius = this.fear.radius(one.config.fearRadius);
      one.update(step, feet, this.frame);
    }
  }

  public destroy(): void {
    for (const one of this.kinds) one.destroy();
    this.root.removeFromParent();
    this.events.destroy();
  }
}
