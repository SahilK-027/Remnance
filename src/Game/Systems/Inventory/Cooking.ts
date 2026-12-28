import { BUFFS } from '../../../Config/buffs';
import { COOKING, FOOD, INGREDIENTS, RECIPES } from '../../../Config/inventory';
import type { BuffId, BuffTimes } from '../../../Types/buffs';
import type {
  Dish,
  DishStack,
  FoodCategory,
  FoodEffect,
  Ingredient,
  QuickFood,
  Recipe,
} from '../../../Types/inventory';

export default class Cooking {
  private static readonly PROTEIN: readonly FoodCategory[] = ['meat', 'fish'];

  public static isProtein(category: FoodCategory): boolean {
    return Cooking.PROTEIN.includes(category);
  }

  public ingredient(id: string): Ingredient {
    const ingredient = INGREDIENTS[id];
    if (!ingredient) throw new Error(`No ingredient ${id}`);
    return ingredient;
  }

  public recipe(id: string): Recipe {
    const recipe = RECIPES.find((entry) => entry.id === id);
    if (!recipe) throw new Error(`No recipe ${id}`);
    return recipe;
  }

  public resolve(
    keys: readonly string[],
    skip: readonly BuffId[] = [],
  ): Dish | null {
    if (keys.length === 0) return null;
    const ingredients = keys.map((key) => this.ingredient(key));
    const categories = new Set(ingredients.map((each) => each.category));
    const recipe = this.bestRecipe(categories, keys);
    const cooked = ingredients.reduce((sum, ingredient) => {
      const multiplier = Cooking.PROTEIN.includes(ingredient.category)
        ? COOKING.proteinMultiplier
        : COOKING.lightMultiplier;
      return sum + ingredient.heal * multiplier;
    }, 0);
    const variety = (categories.size - 1) * COOKING.varietyHearts;
    const hearts = Math.min(
      COOKING.maxHearts,
      Math.round((cooked + recipe.bonus + variety) * COOKING.heartStep) /
        COOKING.heartStep,
    );
    const wind = ingredients.filter((each) => each.trait === 'wind').length;
    return {
      recipe,
      hearts,
      stamina: Math.min(COOKING.maxBonusRings, wind * COOKING.windRings),
      gold: keys.includes(COOKING.goldId),
      refills: ingredients.some((each) => each.refills),
      ...Cooking.dishBuffs(ingredients, skip),
    };
  }

  public rawEffect(id: string): FoodEffect {
    const ingredient = this.ingredient(id);
    return {
      hearts: ingredient.heal,
      stamina: ingredient.trait === 'wind' ? COOKING.rawWindRings : 0,
      gold: id === COOKING.goldId,
      refills: ingredient.refills,
      buffs: this.rawBuffs(id),
      name: FOOD.find((item) => item.id === id)?.name ?? id,
    };
  }

  public dishEffect(stack: DishStack): FoodEffect {
    const dish = this.resolve(stack.keys);
    return {
      hearts: stack.hearts,
      stamina: dish?.stamina ?? 0,
      gold: stack.keys.includes(COOKING.goldId),
      refills: dish?.refills ?? false,
      buffs: Object.fromEntries(
        stack.buffs.map((buff) => [buff, BUFFS.cookedTime]),
      ),
      name: this.recipe(stack.id).name,
    };
  }

  public quickEffect(food: QuickFood): FoodEffect {
    return food.kind === 'raw'
      ? this.rawEffect(food.id)
      : this.dishEffect(food.stack);
  }

  public rawBuffs(id: string): BuffTimes {
    const { trait } = this.ingredient(id);
    return trait && trait !== 'wind' ? { [trait]: BUFFS.rawTime } : {};
  }

  private bestRecipe(
    categories: ReadonlySet<FoodCategory>,
    keys: readonly string[],
  ): Recipe {
    let best = this.recipe('hash');
    let bestScore = -1;
    for (const recipe of RECIPES) {
      if (!recipe.need.every((category) => categories.has(category))) continue;
      if (recipe.only && categories.size !== recipe.need.length) continue;
      if (recipe.ingredient && !keys.includes(recipe.ingredient)) continue;
      const score =
        recipe.need.length * 2 +
        (recipe.only ? 1 : 0) +
        (recipe.ingredient ? 1 : 0);
      if (score > bestScore) {
        best = recipe;
        bestScore = score;
      }
    }
    return best;
  }

  private static dishBuffs(
    ingredients: readonly Ingredient[],
    skip: readonly BuffId[],
  ): { buffs: BuffTimes; options: BuffId[] } {
    const options: BuffId[] = [];
    for (const { trait } of ingredients) {
      if (trait && trait !== 'wind' && !options.includes(trait))
        options.push(trait);
    }
    const kept = options
      .filter((id) => !skip.includes(id))
      .slice(0, BUFFS.maxPerDish);
    return {
      buffs: Object.fromEntries(kept.map((id) => [id, BUFFS.cookedTime])),
      options,
    };
  }
}
