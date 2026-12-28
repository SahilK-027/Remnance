import { BUFFS } from '../../../Config/buffs';
import { PLAYER } from '../../../Config/player';
import { QUICK_EAT } from '../../../Config/quickEat';
import type { FoodTrait } from '../../../Types/buffs';
import type { FoodEffect } from '../../../Types/inventory';
import type { Bite, EatingSetup, EatingState } from '../../../Types/quickEat';
import type SoundEngine from '../../Audio/SoundEngine';
import type Player from '../../Entities/Player/Player';
import type Notices from '../../UI/Notices/Notices';
import type QuickEat from '../../UI/QuickEat/QuickEat';
import type Cooking from './Cooking';
import { buffToast, discoveryToast } from './foodToasts';
import type Inventory from './Inventory';

export default class Eating {
  private readonly player: () => Player | null;
  private readonly inventory: Inventory;
  private readonly cooking: Cooking;
  private readonly quickEat: QuickEat;
  private readonly notices: Notices;
  private readonly sound: SoundEngine;
  private bite: Bite | null;
  private hasCarriedFood: boolean;

  public constructor(setup: EatingSetup) {
    this.player = setup.player;
    this.inventory = setup.inventory;
    this.cooking = setup.cooking;
    this.quickEat = setup.quickEat;
    this.notices = setup.notices;
    this.sound = setup.sound;
    this.bite = null;
    this.hasCarriedFood = false;
  }

  public eat(food: FoodEffect): void {
    const fit = this.player()?.eat(food);
    if (!fit) return;
    const traits: FoodTrait[] = [...fit.kept];
    if (food.stamina > 0) traits.push('wind');
    const toast =
      discoveryToast(this.inventory.discover(traits)) ?? buffToast(food, fit);
    if (toast) this.notices.showToast(toast);
    this.sound.play('eat');
    this.sound.play('ui_heal', { delay: 0.6 });
  }

  public startBite(key: string): void {
    const player = this.player();
    const food = this.inventory.quickFoods.find((entry) => entry.key === key);
    if (!player || !food || this.bite) return;
    const effect = this.cooking.quickEffect(food);
    if (!player.canEat(effect)) {
      const hasBoosts = Object.keys(effect.buffs).length > 0;
      this.warn(hasBoosts ? `${BUFFS.fullText}.` : QUICK_EAT.fullText);
      return;
    }
    this.bite = {
      key: food.key,
      left: QUICK_EAT.biteTime,
      hearts: player.hearts,
    };
  }

  public update(
    delta: number,
    { hasPlayBegun, isBlocked, isAway }: EatingState,
  ): void {
    const { bite } = this;
    const player = this.player();
    this.quickEat.isAvailable = player !== null && hasPlayBegun && !isBlocked;
    if (bite && player) {
      if (player.hearts < bite.hearts) {
        this.bite = null;
        this.warn(QUICK_EAT.interruptedText);
      } else {
        bite.left -= delta;
        if (bite.left <= 0) this.finishBite(bite.key);
      }
    }
    const foods = this.inventory.quickFoods;
    const isShown =
      player !== null &&
      hasPlayBegun &&
      !isAway &&
      (foods.length > 0 || this.bite !== null || this.hasCarriedFood);
    if (isShown && foods.length > 0) this.hasCarriedFood = true;
    const progress = this.bite ? 1 - this.bite.left / QUICK_EAT.biteTime : 0;
    this.quickEat.update({
      foods,
      current: this.inventory.quickFood,
      progress,
      isLow:
        player !== null &&
        player.hearts <= PLAYER.health.max * QUICK_EAT.lowHearts,
      isShown,
    });
  }

  private finishBite(key: string): void {
    this.bite = null;
    const food = this.inventory.quickFoods.find((entry) => entry.key === key);
    if (!food) return;
    const effect = this.cooking.quickEffect(food);
    if (!this.inventory.consume(food)) return;
    this.eat(effect);
  }

  private warn(text: string): void {
    this.notices.showToast({
      text,
      kind: 'warn',
      icon: 'info',
      hold: QUICK_EAT.toastHold,
    });
  }
}
