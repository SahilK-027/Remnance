# Inventory

## Store

`Systems/Inventory/Inventory.ts` holds a count per food id (`Config/inventory.ts` `FOOD`), the cooked dish stacks and the recipe ids cooked at least once. Every change emits `change`; `Game` writes the `inventory` save section on it.

Hunting and foraging add food through `Game.pickUpFood`: koi give Raw Fish, rabbits Rabbit Meat, pronghorns Venison, wolves Wolf Meat, crabs and turtles their meat, bats Bat Wing, fallen hives Honey, forage spots their own id. Each pickup shows the item-get card with the food's icon from `textures/icons/food/`.

## Cooking

`Systems/Inventory/Cooking.ts` turns up to 5 ingredient ids into a dish. Every ingredient has a category (meat, fish, mushroom, fruit, nut) and a raw heal value.

- Recipe: the one whose `need` categories are all in the pot, most specific first (more needed categories, then `only` recipes that allow nothing else). A recipe with an `ingredient` also needs that food id in the pot and wins over an otherwise equal one: a pot of meat only is Wolf Broth, Heron Leg Roast, Venison Stew or Turtle Soup when it holds that meat (bonus 0.5, no buffs), else Meat Skewer. Nothing matches → Campfire Hash.
- Hearts: sum of heal × 1.75 for meat and fish, × 1.25 for the rest, plus the recipe bonus, rounded to quarters, at most 6.
- Bonus stamina: half a ring for one light category (fruit, nut, mushroom), ¾ for two, a full ring for three; a coconut adds half a ring; at most 1½.
- Gold: a Goldcap anywhere in the pot fills the golden heart.

Dishes stack when recipe, hearts and gold match.

## Eating

Fruit and nuts can be eaten raw; meat, fish and mushrooms only cooked. `Player.canEat` allows a meal only when it gains something: a missing heart, an empty golden heart, room in the bonus ring, or (coconut) stamina below full. The bonus ring is a separate pool on `PlayerStamina`, spent before the wheel and never regenerating.

## Menu

`UI/Inventory/InventoryMenu.ts` opens on I or the gear menu, pauses the game, and shares the System menu frame. The top bar shows season, day and time on the left and the tab's count on the right. Six categories sit above the left column: Journey, Food, Arrows, Companions, Outfits, Guide. Tab and Shift+Tab switch category, WASD or the arrow keys move, Enter or Space picks, Q jumps to the Map, E to the System menu, Esc or I closes. The menu reads live state through an `InventoryWorld` snapshot that `Game` builds on every render.

- **Journey** (`JourneyTab.ts`): one card per shrine in unlock order with its key ring. The right side shows the four-step strip (find remnants, pass the trial, take the reward, lift the wall) and the shrine's keys. A found key shows its memory line with a glyph picked by keywords; a missing one shows its route hint and distance, and a click pins it on the HUD objective (`ObjectiveTracker.pin`). The pin is kept in the `objective` save section and comes back on load. It drops once that key is found.
- **Food** (`FoodTab.ts`): owned ingredients (filter chips by category) in pages of 10, then dish stacks in pages of 5, each with chevrons and page dots. Click or Enter puts an ingredient in the pot or shows a dish; hovering a tile names it over the pot. C cooks, X clears the pot, F eats the hovered, shown or selected item. The pot names its dish before cooking, as ??? until that recipe has been cooked once. The top right shows Inyo's hearts. Behind the pot UI, `CookPot.ts` renders the campfire on its own small transparent renderer while the tab is on show: the pot props from `cook_pot.glb`, a stepped-time painted flame on three meshes, sparks, steam wisps and broth bubbles. Added ingredients float at five fixed spots and drop in with a splash; Cook stokes the boil for 2.3 s, flashes and raises the finished dish over the pot. `FoodModels.ts` turns `food_items.glb` into toon models with ink hulls and builds dishes from a vessel, a fill colour mixed from the ingredient categories and the ingredients as toppings; dish tiles show baked icons of those models.
- **Arrows, Companions, Outfits** (`LoadoutTabs.ts`): a 5 × 4 tile grid with E on the equipped entry, a lock on locked ones and NEW on outfits earned since the menu last closed. The right side turns the selected model on a draggable turntable above a text card with its state, how to earn it (travel progress bar, next blood moon or aurora) and the Equip or Wear button. Companions list their abilities and the one-per-day rule; a locked Kiro offers Show on map while a wounded wolf waits.
- **Guide** (`GuideTab.ts`): a card per section; the right side has a tab per rule, then the picked rule with its keys and a note. Unlearned rules show how to learn them.

### 3D previews

`ItemPreview.ts` owns one extra WebGL renderer. It bakes 192 px tile icons into a render target on idle callbacks and runs the live turntable only while a 3D tab is on show. `PreviewModels.ts` builds the models from loaded assets: the arrow GLB with its real trail shader and glow, Mavi and Reva on their posed frames, Shio sitting with a curled, flicking tail, Kiro in his coat with held bone turns, and Inyo in each outfit. Companion tiles use the posed renders in `assets/textures/icons/companions/` instead of a bake. Outfit textures load one at a time for their icon and are released again unless worn. All outfit icons bake once on the loading screen (`InventoryMenu.bakeOutfits`, next to the shader warm-up), so neither the Outfits tab nor a reward card renders during play. Every outfit unlock (pet, Kiro, season, witnessed event, finale, travel) raises an outfit card whose art is that same cached icon, from `InventoryMenu.outfitIcon`; the outfit's reward art is only a fallback if the bake fails. A pet's outfit card follows its pet card as its own card.
