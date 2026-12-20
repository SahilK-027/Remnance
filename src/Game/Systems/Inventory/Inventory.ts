import { COOKING, FOOD, INGREDIENTS } from '../../../Config/inventory';
import type { BuffId, FoodTrait } from '../../../Types/buffs';
import type {
  Dish,
  DishStack,
  InventoryEvents,
  InventorySave,
  QuickFood,
} from '../../../Types/inventory';
import EventEmitter from '../../Core/EventEmitter';

export default class Inventory {
  private readonly counts: Map<string, number>; // food id → count, every food id present
  private readonly known: Set<string>; // recipe ids cooked at least once
  private readonly traits: Set<FoodTrait>; // food effects felt at least once
  private pinned: string | null; // quick-eat food key

  public readonly dishes: DishStack[];
  public readonly events: EventEmitter<InventoryEvents>;

  public constructor(save: InventorySave) {
    this.counts = new Map(
      FOOD.map((food) => [food.id, save.food[food.id] ?? 0]),
    );
    this.known = new Set(save.known);
    this.traits = new Set(save.traits);
    this.pinned = save.pinned;
    this.dishes = save.dishes.map((dish) => ({
      ...dish,
      keys: [...dish.keys],
      buffs: [...dish.buffs],
    }));
    this.events = new EventEmitter();
  }

  public get saveState(): InventorySave {
    return {
      food: Object.fromEntries(this.counts),
      dishes: this.dishes.map((dish) => ({
        ...dish,
        keys: [...dish.keys],
        buffs: [...dish.buffs],
      })),
      known: [...this.known],
      traits: [...this.traits],
      pinned: this.pinned,
    };
  }

  public get quickFoods(): QuickFood[] {
    const foods: QuickFood[] = [];
    for (const stack of this.dishes) {
      if (stack.count <= 0) continue;
      foods.push({
        kind: 'dish',
        key: Inventory.dishKey(stack),
        stack,
        count: stack.count,
      });
    }
    for (const [id, count] of this.counts) {
      if (count <= 0 || !INGREDIENTS[id]?.isRaw) continue;
      foods.push({ kind: 'raw', key: id, id, count });
    }
    return foods;
  }

  public get quickFood(): QuickFood | null {
    const foods = this.quickFoods;
    return foods.find((food) => food.key === this.pinned) ?? foods[0] ?? null;
  }

  public get total(): number {
    let sum = 0;
    for (const count of this.counts.values()) sum += count;
    return sum;
  }

  public count(id: string): number {
    return this.counts.get(id) ?? 0;
  }

  public isKnown(recipeId: string): boolean {
    return this.known.has(recipeId);
  }

  public knowsTrait(trait: FoodTrait): boolean {
    return this.traits.has(trait);
  }

  public discover(traits: readonly FoodTrait[]): FoodTrait[] {
    const found = traits.filter((trait) => !this.traits.has(trait));
    if (found.length === 0) return found;
    for (const trait of found) this.traits.add(trait);
    this.events.emit('change');
    return found;
  }

  public pin(key: string): void {
    if (key === this.pinned) return;
    this.pinned = key;
    this.events.emit('change');
  }

  public consume(food: QuickFood): boolean {
    return food.kind === 'raw'
      ? this.remove(food.id)
      : this.removeDish(food.stack);
  }

  public add(id: string): { count: number; isNew: boolean } {
    const before = this.counts.get(id);
    if (before === undefined) return { count: 0, isNew: false };
    this.counts.set(id, before + 1);
    this.events.emit('change');
    return { count: before + 1, isNew: before === 0 };
  }

  public remove(id: string, amount = 1): boolean {
    const before = this.counts.get(id);
    if (before === undefined || before < amount) return false;
    this.counts.set(id, before - amount);
    this.events.emit('change');
    return true;
  }

  public addDish(
    dish: Dish,
    keys: readonly string[],
  ): { stack: DishStack; isNew: boolean } {
    const buffs = Object.keys(dish.buffs) as BuffId[];
    const id = dish.recipe.id;
    const isNew = !this.known.has(id);
    this.known.add(id);
    const gold = keys.includes(COOKING.goldId);
    let stack = this.dishes.find(
      (entry) =>
        entry.id === id &&
        entry.hearts === dish.hearts &&
        entry.keys.includes(COOKING.goldId) === gold &&
        entry.buffs.length === buffs.length &&
        entry.buffs.every((buff) => buffs.includes(buff)),
    );
    if (stack) stack.count++;
    else {
      stack = {
        id,
        hearts: dish.hearts,
        keys: [...keys],
        buffs,
        count: 1,
      };
      this.dishes.push(stack);
    }
    this.events.emit('change');
    return { stack, isNew };
  }

  public removeDish(stack: DishStack): boolean {
    const index = this.dishes.indexOf(stack);
    if (index < 0) return false;
    stack.count--;
    if (stack.count <= 0) this.dishes.splice(index, 1);
    this.events.emit('change');
    return true;
  }

  public reset(): void {
    for (const id of this.counts.keys()) this.counts.set(id, 0);
    this.dishes.length = 0;
    this.known.clear();
    this.traits.clear();
    this.pinned = null;
    this.events.emit('change');
  }

  private static dishKey(stack: DishStack): string {
    return `dish-${stack.id}-${String(stack.hearts)}-${[...stack.buffs].sort().join('.')}-${String(stack.keys.includes(COOKING.goldId))}`;
  }
}
