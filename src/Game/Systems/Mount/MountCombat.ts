import type {
  MountAttack,
  MountAttackConfig,
  MountCombatConfig,
  MountGait,
} from '../../../Types/mount';
import type { WolfShield } from '../../../Types/wolves';

export default class MountCombat implements WolfShield {
  private readonly config: MountCombatConfig;
  private bites: number;
  private sinceBite: number;
  private healIn: number;
  private downFor: number; // time until he recovers, 0 while on his feet

  public readonly halfLength: number;
  public readonly gap: number;
  public attack: MountAttack | null;
  public blow: number; // counts attacks, so each hits a wolf once

  public constructor(config: MountCombatConfig) {
    this.config = config;
    this.bites = 0;
    this.sinceBite = Infinity;
    this.healIn = 0;
    this.downFor = 0;
    this.halfLength = config.body.half;
    this.gap = config.body.gap;
    this.attack = null;
    this.blow = 0;
  }

  public get isDowned(): boolean {
    return this.downFor > 0;
  }

  public get health(): number {
    return this.isDowned ? 0 : this.most - this.bites;
  }

  public get most(): number {
    return this.config.knockDown.bites;
  }

  public get isJustBitten(): boolean {
    return this.sinceBite === 0;
  }

  public get move(): MountAttackConfig | null {
    return this.attack && this.config.attacks[this.attack];
  }

  public start(gait: MountGait): MountAttack {
    this.blow++;
    this.attack =
      gait === 'gallop'
        ? 'attackGallop'
        : gait === 'trot'
          ? 'attackTrot'
          : 'attackStand';
    return this.attack;
  }

  public isStriking(phase: number): boolean {
    const { move } = this;
    if (!move) return false;
    const [from, to] = move.strike;
    return phase >= from && phase <= to;
  }

  public takeBite(): boolean {
    if (this.downFor > 0) return false;
    const { immune, knockDown, heal } = this.config;
    if (this.sinceBite < immune) return true;
    this.sinceBite = 0;
    this.healIn = heal.after;
    this.bites++;
    if (this.bites < knockDown.bites) return true;
    this.bites = 0;
    this.downFor = knockDown.time;
    this.attack = null;
    return true;
  }

  public reset(): void {
    this.bites = 0;
    this.sinceBite = Infinity;
    this.downFor = 0;
    this.attack = null;
  }

  public update(delta: number): void {
    this.sinceBite += delta;
    this.downFor = Math.max(0, this.downFor - delta);
    if (this.bites === 0) return;
    this.healIn -= delta;
    if (this.healIn > 0) return;
    this.healIn = this.config.heal.every;
    this.bites--;
  }
}
