import { COOKING, FOOD } from '../../../Config/inventory';
import type {
  Dish,
  DishStack,
  InventoryEvents,
  InventorySave,
} from '../../../Types/inventory';
import EventEmitter from '../../Core/EventEmitter';

export default class Inventory {
  private readonly counts: Map<string, number>; // food id → count, every food id present
  private readonly known: Set<string>; // recipe ids cooked at least once

  public readonly dishes: DishStack[];
  public readonly events: EventEmitter<InventoryEvents>;

  public constructor(save: InventorySave) {
    this.counts = new Map(
      FOOD.map((food) => [food.id, save.food[food.id] ?? 0]),
    );
    this.known = new Set(save.known);
    this.dishes = save.dishes.map((dish) => ({
      ...dish,
      keys: [...dish.keys],
    }));
    this.events = new EventEmitter();
  }

  public get saveState(): InventorySave {
    return {
      food: Object.fromEntries(this.counts),
      dishes: this.dishes.map((dish) => ({ ...dish, keys: [...dish.keys] })),
      known: [...this.known],
    };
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
    const id = dish.recipe.id;
    const isNew = !this.known.has(id);
    this.known.add(id);
    const gold = keys.includes(COOKING.goldId);
    let stack = this.dishes.find(
      (entry) =>
        entry.id === id &&
        entry.hearts === dish.hearts &&
        entry.keys.includes(COOKING.goldId) === gold,
    );
    if (stack) stack.count++;
    else {
      stack = { id, hearts: dish.hearts, keys: [...keys], count: 1 };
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
    this.events.emit('change');
  }
}
