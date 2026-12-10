import { COOKING, INGREDIENTS, RECIPES } from '../../../Config/inventory';
import type {
  Dish,
  FoodCategory,
  Ingredient,
  Recipe,
} from '../../../Types/inventory';

export default class Cooking {
  private static readonly PROTEIN: readonly FoodCategory[] = ['meat', 'fish'];
  private static readonly LIGHT: readonly FoodCategory[] = [
    'fruit',
    'nut',
    'mush',
  ];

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

  public resolve(keys: readonly string[]): Dish | null {
    if (keys.length === 0) return null;
    const categories = new Set(
      keys.map((key) => this.ingredient(key).category),
    );
    const recipe = this.bestRecipe(categories);
    const cooked = keys.reduce((sum, key) => {
      const ingredient = this.ingredient(key);
      const multiplier = Cooking.PROTEIN.includes(ingredient.category)
        ? COOKING.proteinMultiplier
        : COOKING.lightMultiplier;
      return sum + ingredient.heal * multiplier;
    }, 0);
    const hearts = Math.min(
      COOKING.maxHearts,
      Math.round((cooked + recipe.bonus) * COOKING.heartStep) /
        COOKING.heartStep,
    );
    const light = Cooking.LIGHT.filter((category) =>
      categories.has(category),
    ).length;
    const boost = keys.includes('coconut') ? COOKING.coconutBoost : 0;
    const stamina = light
      ? Math.min(
          COOKING.maxBonusRings,
          (COOKING.staminaLadder[light] ?? 0) + boost,
        )
      : 0;
    return { recipe, hearts, stamina, gold: keys.includes(COOKING.goldId) };
  }

  private bestRecipe(categories: ReadonlySet<FoodCategory>): Recipe {
    let best = this.recipe('hash');
    let bestScore = -1;
    for (const recipe of RECIPES) {
      if (!recipe.need.every((category) => categories.has(category))) continue;
      if (recipe.only && categories.size !== recipe.need.length) continue;
      const score = recipe.need.length * 2 + (recipe.only ? 1 : 0);
      if (score > bestScore) {
        best = recipe;
        bestScore = score;
      }
    }
    return best;
  }
}
