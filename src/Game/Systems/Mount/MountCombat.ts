import { PLAYER } from '../../../Config/player';
import type {
  MountAttack,
  MountAttackConfig,
  MountCombatConfig,
  MountGait,
  MountWoundsSave,
} from '../../../Types/mount';
import type { FoeAim, WolfShield } from '../../../Types/wolves';
import HurtFlash from '../../Entities/HurtFlash';

export default class MountCombat implements WolfShield {
  private readonly config: MountCombatConfig;
  private readonly aims: Readonly<Record<MountAttack, FoeAim>>;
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
    const { attackStand, attackTrot, attackGallop } = config.attacks;
    this.aims = {
      attackStand: { ...config.aim, within: attackStand.aimWithin },
      attackTrot: { ...config.aim, within: attackTrot.aimWithin },
      attackGallop: { ...config.aim, within: attackGallop.aimWithin },
    };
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

  public get restLeft(): number {
    return this.downFor;
  }

  public get health(): number {
    return this.isDowned ? 0 : this.most - this.bites;
  }

  public get most(): number {
    return this.config.knockDown.bites;
  }

  public get wounds(): MountWoundsSave {
    return { bites: this.bites, restLeft: this.downFor };
  }

  public get isJustBitten(): boolean {
    return this.sinceBite === 0;
  }

  public get flash(): number {
    return HurtFlash.strength(PLAYER.health.flashTime - this.sinceBite);
  }

  public get arc(): number {
    return this.config.aim.arc;
  }

  public get move(): MountAttackConfig | null {
    return this.attack && this.config.attacks[this.attack];
  }

  public aimFor(gait: MountGait): FoeAim {
    return this.aims[this.attack ?? this.pick(gait, null)];
  }

  public start(gait: MountGait, distance: number | null): MountAttack {
    this.blow++;
    this.attack = this.pick(gait, distance);
    return this.attack;
  }

  public canLand(
    gait: MountGait,
    distance: number,
    side: number,
    isLocked: boolean,
  ): boolean {
    const { within, keep, arc } =
      this.config.attacks[this.pick(gait, distance)].lock;
    return distance <= within + (isLocked ? keep : 0) && Math.abs(side) <= arc;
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

  public putAway(): void {
    this.sinceBite = Infinity;
    this.attack = null;
  }

  public reset(): void {
    this.putAway();
    this.bites = 0;
    this.downFor = 0;
  }

  public restore({ bites, restLeft }: MountWoundsSave): void {
    const { knockDown, heal } = this.config;
    this.bites = Math.min(Math.max(0, bites), knockDown.bites - 1);
    this.downFor = Math.min(Math.max(0, restLeft), knockDown.time);
    this.healIn = heal.after;
  }

  public update(delta: number): void {
    this.sinceBite += delta;
    if (this.downFor > 0) {
      this.downFor = Math.max(0, this.downFor - delta);
      if (this.downFor === 0) this.wake();
      return;
    }
    if (this.bites === 0) return;
    this.healIn -= delta;
    if (this.healIn > 0) return;
    this.healIn = this.config.heal.every;
    this.bites--;
  }

  private pick(gait: MountGait, distance: number | null): MountAttack {
    if (gait === 'gallop') return 'attackGallop';
    const isShort = distance !== null && distance > this.config.aim.reach;
    return gait === 'trot' || isShort ? 'attackTrot' : 'attackStand';
  }

  private wake(): void {
    this.bites = this.most - this.config.knockDown.wakeHealth;
    this.healIn = this.config.heal.after;
  }
}
