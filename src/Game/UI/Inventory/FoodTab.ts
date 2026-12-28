import type * as THREE from 'three';
import { BUFFS } from '../../../Config/buffs';
import { COOKING, FOOD } from '../../../Config/inventory';
import type { BuffFit, BuffId, BuffTimes } from '../../../Types/buffs';
import type {
  BagEntry,
  BakeEntry,
  Dish,
  DishStack,
  FoodCategory,
  FoodEffect,
  FoodTabParts,
  InventoryMenuEvents,
  PreviewSources,
} from '../../../Types/inventory';
import type EventEmitter from '../../Core/EventEmitter';
import Cooking from '../../Systems/Inventory/Cooking';
import type Inventory from '../../Systems/Inventory/Inventory';
import { clock } from '../../Utils/clock';
import { iconHref } from '../../Utils/icons';
import { loadImage } from '../../Utils/loadImage';
import {
  clonePart,
  cloneSvgPart,
  svgElement,
  templatePart,
} from '../../Utils/template';
import CookPot from './CookPot';
import FoodModels from './FoodModels';
import type ItemPreview from './ItemPreview';
import type PreviewModels from './PreviewModels';

export default class FoodTab {
  private static readonly COLUMNS = 4;
  private static readonly MESSAGE_TIME = 1400;
  private static readonly RING_NAMES: Readonly<Record<string, string>> = {
    '0.25': '¼',
    '0.5': '½',
    '0.75': '¾',
    '1': '1',
    '1.25': '1¼',
    '1.5': '1½',
  };
  private static readonly POT_HINT = 'Mix food types for more hearts';

  private readonly root: HTMLElement;
  private readonly bag: HTMLElement;
  private readonly name: HTMLElement;
  private readonly meta: HTMLElement;
  private readonly desc: HTMLElement;
  private readonly stat: HTMLElement;
  private readonly potUi: HTMLElement;
  private readonly slots: HTMLElement;
  private readonly dishName: HTMLElement;
  private readonly why: HTMLElement;
  private readonly cookButton: HTMLButtonElement;
  private readonly result: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly flash: HTMLElement;
  private readonly preview: ItemPreview;
  private readonly models: PreviewModels;
  private readonly sources: () => PreviewSources;
  private readonly dishModels: Map<string, THREE.Object3D>; // dish icon key → fitted model
  private readonly inventory: Inventory;
  private readonly cooking: Cooking;
  private readonly canEat: (food: FoodEffect) => boolean;
  private readonly fitBuffs: (times: BuffTimes) => BuffFit;
  private readonly events: EventEmitter<InventoryMenuEvents>;
  private readonly eatFood: (food: FoodEffect) => void;
  private readonly inPot: string[];
  private readonly skip: BuffId[]; // pot effects the cook dropped to fit the per-dish limit
  private choice: BuffId[] | null; // effects ticked in the choose dialog, null while it is closed
  private readonly spots: number[]; // pot spot per ingredient, parallel to inPot
  private readonly pages: { ingredient: number; dish: number };
  private entries: BagEntry[];
  private filter: FoodCategory | 'all';
  private selected: number;
  private hovered: BagEntry | null;
  private viewed: DishStack | null;
  private served: DishStack | null; // the dish just cooked, null once eaten or saved
  private isCooking: boolean;
  private isActive: boolean;
  private pot: CookPot | null;
  private messageTimer: number;

  public constructor(parts: FoodTabParts) {
    this.root = parts.root;
    this.bag = this.part('.inventory-list');
    this.name = this.part('.food-head h3');
    this.meta = this.part('.food-meta');
    this.desc = this.part('.food-desc');
    this.stat = this.part('.food-stat');
    this.potUi = this.part('.food-pot-ui');
    this.slots = this.part('.food-slots');
    this.dishName = this.part('.food-dish-name');
    this.why = this.part('.food-pot-ui .food-why');
    this.cookButton = templatePart(
      this.root,
      '[data-act="cook"]',
      HTMLButtonElement,
      'InventoryMenu',
    );
    this.result = this.part('.food-result');
    this.panel = this.part('.food-panel');
    this.flash = this.part('.food-flash');
    this.preview = parts.preview;
    this.models = parts.models;
    this.sources = parts.sources;
    this.dishModels = new Map();
    this.inventory = parts.inventory;
    this.cooking = parts.cooking;
    this.canEat = parts.canEat;
    this.fitBuffs = parts.fitBuffs;
    this.events = parts.events;
    this.eatFood = parts.eat;
    this.inPot = [];
    this.skip = [];
    this.choice = null;
    this.spots = [];
    this.pages = { ingredient: 0, dish: 0 };
    this.entries = [];
    this.filter = 'all';
    this.selected = 0;
    this.hovered = null;
    this.viewed = null;
    this.served = null;
    this.isCooking = false;
    this.isActive = false;
    this.pot = null;
    this.messageTimer = 0;
    this.preview.onBaked(this.onBaked);
  }

  public async warmUp(): Promise<void> {
    const { food } = this.sources();
    const pot = this.cookPot();
    if (!food || !pot) return;
    const samples = food.samples();
    await Promise.all([pot.warmUp(), this.preview.warmUp(samples)]);
    for (const sample of samples) FoodModels.disposeOwn(sample);
    this.bakeDishes();
  }

  public render(): void {
    this.isActive = true;
    this.prunePot();
    this.bag.className = 'inventory-list food-list';
    this.entries = this.listEntries();
    if (this.viewed && !this.inventory.dishes.includes(this.viewed)) {
      this.viewed = null;
      this.pot?.showDish(null);
    }
    this.selected = Math.min(
      this.selected,
      Math.max(0, this.entries.length - 1),
    );
    this.bakeDishes();
    this.renderBag();
    this.renderHead();
    this.renderPot();
    const pot = this.cookPot();
    if (pot) pot.mount(this.panel);
  }

  public pause(): void {
    if (!this.isActive) return;
    this.isActive = false;
    this.choice = null;
    this.result.classList.remove('choosing');
    if (this.served) {
      this.served = null;
      this.isCooking = false;
      this.pot?.showDish(null);
      this.pot?.endCook();
    } else if (this.isCooking) {
      this.pot?.cancel();
      this.completeCook();
      this.isCooking = false;
    }
    this.hovered = null;
    this.pot?.stop();
  }

  public click(target: Element): boolean {
    const action = target.closest<HTMLElement>('[data-act]')?.dataset.act;
    if (action === 'cook') this.cook();
    else if (action === 'save') this.saveDish();
    else if (action === 'back') this.view(null);
    else if (action === 'eat' && this.served) this.eatServed(this.served);
    else if (action === 'eat' && this.viewed) {
      this.eat({ kind: 'dish', stack: this.viewed });
    } else if (!this.clickChoice(target) && !this.clickBag(target))
      return false;
    return true;
  }

  public hover(target: Element | null): void {
    const tile = target?.closest<HTMLElement>('.food-list [data-index]');
    const entry = tile
      ? (this.entries[Number(tile.dataset.index)] ?? null)
      : null;
    if (entry === this.hovered) return;
    this.hovered = entry;
    this.renderHead();
  }

  public key(code: string): boolean {
    if (this.choice) {
      if (code === 'Escape') this.closeChoice();
      else if (['Enter', 'KeyC'].includes(code))
        this.confirmChoice(this.cooking.resolve(this.inPot)?.options ?? []);
      return true;
    }
    if (this.served) {
      if (code === 'Escape') return false;
      if (code === 'KeyF') this.eatServed(this.served);
      else if (['Enter', 'Space', 'KeyC'].includes(code)) this.saveDish();
      return true;
    }
    switch (code) {
      case 'KeyC':
        this.cook();
        return true;
      case 'KeyX':
        this.clearPot();
        return true;
      case 'KeyF': {
        const shown = this.viewed
          ? ({ kind: 'dish', stack: this.viewed } as const)
          : this.entries[this.selected];
        const entry = this.hovered ?? shown;
        if (entry) this.eat(entry);
        return true;
      }
      case 'Enter':
      case 'Space':
        this.activate(this.selected);
        return true;
      case 'ArrowRight':
      case 'KeyD':
        this.move(1);
        return true;
      case 'ArrowLeft':
      case 'KeyA':
        this.move(-1);
        return true;
      case 'ArrowDown':
      case 'KeyS':
        this.move(FoodTab.COLUMNS);
        return true;
      case 'ArrowUp':
      case 'KeyW':
        this.move(-FoodTab.COLUMNS);
        return true;
      default:
        return false;
    }
  }

  public dishIcon(stack: DishStack): string {
    const icon = this.preview.icon(FoodTab.dishKey(stack));
    if (icon) return icon;
    const entry = this.bakeEntry(stack);
    if (entry) this.preview.enqueue([entry]);
    return '';
  }

  public close(): void {
    this.pause();
    this.served = null;
    this.hovered = null;
    this.viewed = null;
    window.clearTimeout(this.messageTimer);
    this.messageTimer = 0;
  }

  public destroy(): void {
    this.preview.offBaked(this.onBaked);
    this.pot?.destroy();
    for (const model of this.dishModels.values()) FoodModels.disposeOwn(model);
    this.dishModels.clear();
  }

  private readonly onBaked = (key: string): void => {
    if (!key.startsWith('dish-') || !this.preview.icon(key)) return;
    if (this.isActive) this.renderBag();
    this.events.emit('dishIconReady');
  };

  private prunePot(): void {
    if (this.isCooking) return;
    const used = new Map<string, number>();
    for (let index = this.inPot.length - 1; index >= 0; index--) {
      const id = this.inPot[index] ?? '';
      const count = (used.get(id) ?? 0) + 1;
      used.set(id, count);
    }
    let isChanged = false;
    for (const [id, count] of used) {
      let extra = count - this.inventory.count(id);
      while (extra > 0) {
        const index = this.inPot.lastIndexOf(id);
        this.inPot.splice(index, 1);
        this.spots.splice(index, 1);
        extra--;
        isChanged = true;
      }
    }
    if (isChanged) this.pot?.setItems(this.inPot, this.spots);
  }

  private cookPot(): CookPot | null {
    if (this.pot) return this.pot;
    const { food, steamPuff } = this.sources();
    if (!food || !steamPuff) return null;
    this.pot = new CookPot(food, steamPuff);
    this.pot.onFlash = (opacity) => {
      this.flash.style.opacity = opacity > 0.004 ? opacity.toFixed(3) : '0';
    };
    this.pot.setItems(this.inPot, this.spots);
    return this.pot;
  }

  private static dishKey(stack: DishStack): string {
    return `dish-${stack.id}-${[...stack.keys].sort().join('.')}`;
  }

  private dishModel(stack: DishStack): THREE.Object3D | null {
    const key = FoodTab.dishKey(stack);
    const cached = this.dishModels.get(key);
    if (cached) return cached;
    const { food } = this.sources();
    if (!food) return null;
    const model = food.dish(
      this.cooking.recipe(stack.id).vessel,
      stack.keys,
      (id) => this.cooking.ingredient(id).category,
    );
    this.dishModels.set(key, model);
    return model;
  }

  private bakeDishes(): void {
    if (this.isCooking) return;
    const entries = [];
    for (const stack of this.inventory.dishes) {
      const entry = this.bakeEntry(stack);
      if (entry) entries.push(entry);
    }
    const current = this.entries[this.selected];
    this.preview.enqueue(
      entries,
      current?.kind === 'dish' ? FoodTab.dishKey(current.stack) : null,
    );
  }

  private bakeEntry(stack: DishStack): BakeEntry | null {
    const model = this.dishModel(stack);
    if (!model) return null;
    return {
      key: FoodTab.dishKey(stack),
      make: () => this.models.dish(model.clone()),
    };
  }

  private part(selector: string): HTMLElement {
    return templatePart(this.root, selector, HTMLElement, 'InventoryMenu');
  }

  private clone(name: string): HTMLElement {
    return clonePart(this.root, name, 'InventoryMenu');
  }

  private listEntries(): BagEntry[] {
    const entries: BagEntry[] = [];
    for (const food of FOOD) {
      const count = this.inventory.count(food.id);
      if (count <= 0) continue;
      const { category } = this.cooking.ingredient(food.id);
      if (this.filter !== 'all' && category !== this.filter) continue;
      const used = this.inPot.filter((id) => id === food.id).length;
      entries.push({
        kind: 'ingredient',
        id: food.id,
        left: Math.max(0, count - used),
      });
    }
    for (const stack of this.inventory.dishes)
      entries.push({ kind: 'dish', stack });
    return entries;
  }

  private renderBag(): void {
    const ingredients = this.entries.filter(
      (entry) => entry.kind === 'ingredient',
    );
    const dishes = this.entries.filter((entry) => entry.kind === 'dish');
    const isBagEmpty = this.inventory.total === 0;
    const perPage = isBagEmpty ? FoodTab.COLUMNS : FoodTab.COLUMNS * 2;
    const current = this.entries[this.selected];
    if (current?.kind === 'ingredient') {
      this.pages.ingredient = Math.floor(
        ingredients.indexOf(current) / perPage,
      );
    } else if (current) {
      this.pages.dish = Math.floor(dishes.indexOf(current) / FoodTab.COLUMNS);
    }
    this.bag.replaceChildren(
      this.section(
        'Ingredients',
        'ingredient',
        ingredients.length,
        perPage,
        true,
      ),
      ...this.emptyNote(isBagEmpty, ingredients.length),
      this.pager('ingredient', ingredients, perPage),
      this.section('Dishes', 'dish', dishes.length, FoodTab.COLUMNS, false),
      this.pager('dish', dishes, FoodTab.COLUMNS),
    );
  }

  private section(
    title: string,
    id: 'ingredient' | 'dish',
    count: number,
    perPage: number,
    hasChips: boolean,
  ): HTMLElement {
    const element = this.clone('section');
    templatePart(
      element,
      '.food-section-name',
      HTMLElement,
      'InventoryMenu',
    ).textContent = title;
    const pageCount = Math.max(1, Math.ceil(count / perPage));
    templatePart(
      element,
      '.food-page-label',
      HTMLElement,
      'InventoryMenu',
    ).textContent =
      pageCount > 1
        ? `Page ${String(this.pages[id] + 1)} of ${String(pageCount)}`
        : '';
    const chips = templatePart(
      element,
      '.food-chips',
      HTMLElement,
      'InventoryMenu',
    );
    if (hasChips) {
      element.classList.add('with-chips');
      const filters: (FoodCategory | 'all')[] = [
        'all',
        'meat',
        'fish',
        'mush',
        'fruit',
        'nut',
      ];
      for (const filter of filters) {
        const chip = this.clone('chip');
        chip.textContent =
          filter === 'all' ? 'All' : COOKING.categoryNames[filter];
        chip.dataset.filter = filter;
        chip.classList.toggle('on', filter === this.filter);
        chips.append(chip);
      }
    } else if (count === 0) {
      chips.textContent = 'Cooked dishes appear here';
      chips.classList.add('food-note');
    }
    return element;
  }

  private emptyNote(
    isBagEmpty: boolean,
    ingredientCount: number,
  ): HTMLElement[] {
    if (isBagEmpty) return [this.clone('empty-bag')];
    if (ingredientCount > 0 || this.filter === 'all') return [];
    const note = this.clone('empty-bag');
    note.classList.add('slim');
    templatePart(note, 'small', HTMLElement, 'InventoryMenu').textContent =
      `No ${COOKING.categoryNames[this.filter].toLowerCase()} in your Inventory.`;
    return [note];
  }

  private pager(
    id: 'ingredient' | 'dish',
    list: readonly BagEntry[],
    perPage: number,
  ): HTMLElement {
    const element = this.clone('pager');
    element.dataset.pager = id;
    const track = templatePart(
      element,
      '.food-track',
      HTMLElement,
      'InventoryMenu',
    );
    const pageCount = Math.max(1, Math.ceil(list.length / perPage));
    this.pages[id] = Math.min(Math.max(0, this.pages[id]), pageCount - 1);
    for (let page = 0; page < pageCount; page++) {
      const grid = this.clone('food-grid');
      const slice = list.slice(page * perPage, (page + 1) * perPage);
      for (const entry of slice) grid.append(this.tile(entry));
      for (let i = slice.length; i < perPage; i++)
        grid.append(this.clone('empty-tile'));
      track.append(grid);
    }
    track.style.transform = `translateX(${String(-this.pages[id] * 100)}%)`;
    const dots = templatePart(
      element,
      '.food-dots',
      HTMLElement,
      'InventoryMenu',
    );
    if (pageCount > 1) {
      for (let page = 0; page < pageCount; page++) {
        const dot = document.createElement('i');
        dot.dataset.dot = String(page);
        dot.classList.toggle('on', page === this.pages[id]);
        dots.append(dot);
      }
    } else dots.remove();
    for (const chevron of element.querySelectorAll<HTMLElement>(
      '.food-chevron',
    )) {
      const step = Number(chevron.dataset.turn);
      const next = this.pages[id] + step;
      chevron.hidden = next < 0 || next >= pageCount;
    }
    return element;
  }

  private tile(entry: BagEntry): HTMLElement {
    const tile = this.clone('food-tile');
    const index = this.entries.indexOf(entry);
    tile.dataset.index = String(index);
    tile.classList.toggle('selected', index === this.selected);
    const image = templatePart(tile, 'img', HTMLImageElement, 'InventoryMenu');
    const count = templatePart(
      tile,
      '.inventory-count',
      HTMLElement,
      'InventoryMenu',
    );
    const actions = templatePart(
      tile,
      '.food-tile-actions',
      HTMLElement,
      'InventoryMenu',
    );
    const setWaiting = (isWaiting: boolean): void => {
      tile.classList.toggle('loading', isWaiting);
    };
    if (entry.kind === 'ingredient') {
      loadImage(image, this.foodIcon(entry.id), setWaiting);
      count.textContent = `×${String(entry.left)}`;
      tile.classList.toggle('used', entry.left <= 0);
      if (entry.left <= 0) actions.remove();
      else if (!this.cooking.ingredient(entry.id).isRaw) {
        actions.querySelector('[data-tile="eat"]')?.remove();
      }
    } else {
      loadImage(image, this.dishIcon(entry.stack), setWaiting);
      count.textContent = `×${String(entry.stack.count)}`;
      tile.classList.toggle('viewed', entry.stack === this.viewed);
      actions.remove();
    }
    return tile;
  }

  private foodIcon(id: string): string {
    return FOOD.find((food) => food.id === id)?.icon ?? '';
  }

  private renderHead(): void {
    if (this.messageTimer) return;
    const entry =
      this.hovered ??
      (this.viewed ? ({ kind: 'dish', stack: this.viewed } as const) : null);
    if (entry?.kind === 'ingredient') {
      const food = FOOD.find((item) => item.id === entry.id);
      const ingredient = this.cooking.ingredient(entry.id);
      this.name.textContent = food?.name ?? '';
      this.meta.textContent = `${COOKING.categoryNames[ingredient.category]} · ${food?.source ?? ''}`;
      this.desc.textContent = food?.text ?? '';
      this.fillTraits(entry.id);
    } else if (entry?.kind === 'dish') {
      const recipe = this.cooking.recipe(entry.stack.id);
      this.name.textContent = recipe.name;
      this.meta.textContent = 'Dish';
      this.desc.textContent = recipe.text;
      const effect = this.cooking.dishEffect(entry.stack);
      if (this.viewed) this.fillGains(this.stat, effect);
      else this.fillEffects(this.stat, effect, '');
    } else {
      this.name.textContent = 'Cooking pot';
      this.meta.textContent = this.inventory.total
        ? 'Point at a food to see what it does.'
        : 'Hunt and forage to find food.';
      this.desc.textContent = this.inventory.total
        ? 'Click a food to add it. Press F to eat fruit and pine cones raw.'
        : '';
      this.stat.replaceChildren();
    }
  }

  private renderPot(): void {
    const isViewing = this.viewed !== null || this.served !== null;
    this.potUi.classList.toggle('hidden', isViewing);
    this.slots.classList.toggle('hidden', isViewing);
    if (this.viewed && !this.served) {
      const card = this.clone('dish-view');
      const eat = templatePart(
        card,
        '[data-act="eat"]',
        HTMLButtonElement,
        'InventoryMenu',
      );
      eat.disabled = !this.canEat(this.cooking.dishEffect(this.viewed));
      this.result.replaceChildren(card);
      this.result.classList.add('on', 'bare');
    } else if (!this.served && !this.choice) {
      this.result.replaceChildren();
      this.result.classList.remove('on', 'bare');
    }
    const slots: HTMLElement[] = [];
    for (let i = 0; i < COOKING.potSize; i++) {
      const slot = this.clone('slot');
      const id = this.inPot[i];
      if (!id) slot.querySelector('img')?.remove();
      if (id) {
        slot.classList.add('full');
        slot.dataset.pot = String(i);
        templatePart(slot, 'img', HTMLImageElement, 'InventoryMenu').src =
          this.foodIcon(id);
      }
      slots.push(slot);
    }
    this.slots.replaceChildren(...slots);
    const dish = this.cooking.resolve(this.inPot);
    const isKnown = dish !== null && this.inventory.isKnown(dish.recipe.id);
    this.dishName.classList.toggle('unknown', !isKnown);
    if (dish) {
      this.dishName.textContent = isKnown
        ? dish.recipe.name
        : '??? (new recipe)';
      const isOver = dish.options.length > BUFFS.maxPerDish;
      this.fillEffects(
        this.why,
        {
          ...FoodTab.effectOf(dish),
          buffs: Object.fromEntries(
            dish.options.map((id) => [id, BUFFS.cookedTime]),
          ),
        },
        isOver
          ? `Pick ${String(BUFFS.maxPerDish)} of ${String(dish.options.length)} boosts when you cook`
          : FoodTab.POT_HINT,
        !isOver,
      );
    } else {
      this.dishName.textContent = 'Empty pot';
      this.say(
        this.why,
        this.inventory.total
          ? `Add up to ${String(COOKING.potSize)} ingredients`
          : 'Hunt and forage to find food',
        'dim',
      );
    }
    this.cookButton.disabled =
      this.inPot.length === 0 ||
      this.served !== null ||
      this.isCooking ||
      this.choice !== null;
  }

  private openChoice(options: readonly BuffId[]): void {
    this.choice = options.slice(0, BUFFS.maxPerDish);
    this.renderChoice(options);
  }

  private renderChoice(options: readonly BuffId[]): void {
    const { choice } = this;
    if (!choice) return;
    const max = BUFFS.maxPerDish;
    const card = this.clone('choice');
    card.classList.toggle(
      'still',
      this.result.querySelector('.food-choice') !== null,
    );
    templatePart(card, 'h4', HTMLElement, 'InventoryMenu').textContent =
      `Choose ${String(max)} boosts`;
    templatePart(card, 'p', HTMLElement, 'InventoryMenu').textContent =
      `Each boost lasts ${clock(BUFFS.cookedTime)}`;
    const list = templatePart(
      card,
      '.food-choice-list',
      HTMLElement,
      'InventoryMenu',
    );
    for (const id of options) {
      const buff = BUFFS.list[id];
      const row = this.clone('choice-option');
      row.dataset.choice = id;
      row.style.setProperty('--tint', buff.color);
      row.classList.toggle('on', choice.includes(id));
      templatePart(
        row,
        '.food-choice-tick',
        HTMLElement,
        'InventoryMenu',
      ).textContent = choice.includes(id) ? '−' : '+';
      const icon = templatePart(row, 'use', SVGUseElement, 'InventoryMenu');
      icon.setAttribute('href', iconHref(buff.icon));
      templatePart(row, 'b', HTMLElement, 'InventoryMenu').textContent =
        buff.name;
      templatePart(row, 'small', HTMLElement, 'InventoryMenu').textContent =
        buff.effect;
      list.append(row);
    }
    templatePart(
      card,
      '.food-choice-count',
      HTMLElement,
      'InventoryMenu',
    ).textContent = `${String(choice.length)} of ${String(max)} chosen`;
    templatePart(
      card,
      '[data-act="choice-cook"]',
      HTMLButtonElement,
      'InventoryMenu',
    ).disabled = choice.length === 0;
    this.result.replaceChildren(card);
    this.result.classList.remove('bare');
    this.result.classList.add('on', 'choosing');
  }

  private clickChoice(target: Element): boolean {
    const choice = this.choice;
    if (!choice) return false;
    const options = this.cooking.resolve(this.inPot)?.options ?? [];
    const action = target.closest<HTMLElement>('[data-act]')?.dataset.act;
    if (action === 'choice-back') {
      this.closeChoice();
      return true;
    }
    if (action === 'choice-cook') {
      this.confirmChoice(options);
      return true;
    }
    const id = target.closest<HTMLElement>('[data-choice]')?.dataset.choice;
    const picked = options.find((option) => option === id);
    if (!picked) return true;
    const index = choice.indexOf(picked);
    if (index >= 0) choice.splice(index, 1);
    else {
      if (choice.length >= BUFFS.maxPerDish) choice.shift();
      choice.push(picked);
    }
    this.renderChoice(options);
    return true;
  }

  private confirmChoice(options: readonly BuffId[]): void {
    const choice = this.choice;
    if (!choice || choice.length === 0) return;
    this.skip.splice(
      0,
      this.skip.length,
      ...options.filter((id) => !choice.includes(id)),
    );
    this.choice = null;
    this.result.classList.remove('choosing');
    this.startCook();
  }

  private closeChoice(): void {
    if (!this.choice) return;
    this.choice = null;
    this.result.classList.remove('choosing');
    this.render();
  }

  private fillEffects(
    target: HTMLElement,
    effect: FoodEffect,
    note: string,
    checkSlots = true,
  ): void {
    const parts: Element[] = [];
    if (effect.hearts > 0) parts.push(this.heartRow('Heals', effect.hearts));
    const fit = checkSlots
      ? this.fitBuffs(effect.buffs)
      : { kept: Object.keys(effect.buffs) as BuffId[], dropped: [] };
    for (const id of fit.kept) {
      const time = effect.buffs[id] ?? 0;
      parts.push(this.buffChip(id, `${BUFFS.list[id].name} ${clock(time)}`));
    }
    for (const id of fit.dropped)
      parts.push(this.skippedChip(id, 'slots full'));
    if (effect.stamina) {
      const ring = FoodTab.ringText(effect.stamina);
      parts.push(this.effect(`Extra stamina +${ring}`, 'wind'));
    }
    if (effect.refills) parts.push(this.effect('Refills stamina', 'wind'));
    if (effect.gold) parts.push(this.effect('Golden heart', 'gold'));
    if (note) parts.push(this.effect(note, 'dim'));
    target.replaceChildren(...parts);
  }

  private fillGains(target: HTMLElement, effect: FoodEffect): void {
    const hearts: Element[] = [];
    if (effect.hearts > 0) hearts.push(this.heartRow('', effect.hearts));
    if (effect.gold) hearts.push(this.goldRow());
    const boosts: Element[] = [];
    const fit = this.fitBuffs(effect.buffs);
    for (const id of fit.kept)
      boosts.push(this.buffRow(id, clock(effect.buffs[id] ?? 0)));
    for (const id of fit.dropped) {
      const row = this.buffRow(id, 'Not added');
      row.classList.add('skipped');
      boosts.push(row);
    }
    if (fit.dropped.length > 0) {
      const max = String(BUFFS.maxActive);
      boosts.push(this.effect(`You can have ${max} boosts at a time.`, 'dim'));
    }
    const stamina: Element[] = [];
    if (effect.stamina) {
      const ring = FoodTab.ringText(effect.stamina);
      const { name, effect: text } = BUFFS.wind;
      stamina.push(this.gainRow(name, text, `+${ring}`));
    }
    if (effect.refills)
      stamina.push(this.gainRow('Full stamina', 'Refills all your stamina'));
    target.replaceChildren(
      ...this.gainList('Hearts', hearts),
      ...this.gainList('Boosts', boosts),
      ...this.gainList('Stamina', stamina),
    );
  }

  private gainList(title: string, rows: readonly Element[]): HTMLElement[] {
    if (rows.length === 0) return [];
    const list = this.clone('gain-list');
    templatePart(list, 'h5', HTMLElement, 'InventoryMenu').textContent = title;
    list.append(...rows);
    return [list];
  }

  private gainRow(name: string, text: string, value = ''): HTMLElement {
    const row = this.clone('gain-row');
    templatePart(row, 'b', HTMLElement, 'InventoryMenu').textContent = name;
    templatePart(row, 'small', HTMLElement, 'InventoryMenu').textContent = text;
    templatePart(row, 'em', HTMLElement, 'InventoryMenu').textContent = value;
    return row;
  }

  private buffRow(id: BuffId, value: string): HTMLElement {
    const buff = BUFFS.list[id];
    const row = this.gainRow(buff.name, buff.effect, value);
    row.style.setProperty('--tint', buff.color);
    const icon = svgElement('svg', { 'aria-hidden': 'true' });
    icon.append(svgElement('use', { href: iconHref(buff.icon) }));
    row.prepend(icon);
    return row;
  }

  private goldRow(): HTMLElement {
    const row = this.gainRow('Golden heart', 'Fills your golden heart');
    row.classList.add('gold');
    const heart = cloneSvgPart(this.root, 'heart', 'InventoryMenu');
    heart.classList.add('gold');
    heart.style.setProperty('--fill', '1');
    row.prepend(heart);
    return row;
  }

  private fillTraits(id: string): void {
    const ingredient = this.cooking.ingredient(id);
    const { trait } = ingredient;
    const parts: Element[] = [];
    if (ingredient.isRaw) parts.push(this.heartRow('Raw', ingredient.heal));
    if (trait === 'wind')
      parts.push(this.effect('Extra stamina when cooked', 'wind'));
    else if (trait) {
      const buff = BUFFS.list[trait];
      parts.push(this.buffChip(trait, `${buff.name} · ${buff.effect}`));
    }
    if (ingredient.refills) parts.push(this.effect('Refills stamina', 'wind'));
    if (id === COOKING.goldId) parts.push(this.effect('Golden heart', 'gold'));
    if (!trait && Cooking.isProtein(ingredient.category))
      parts.push(this.effect('Heals more when cooked', 'hearty'));
    const each =
      trait && trait !== 'wind'
        ? ` · ${clock(BUFFS.cookedTime)} cooked${ingredient.isRaw ? `, ${clock(BUFFS.rawTime)} raw` : ''}`
        : '';
    const how = ingredient.isRaw ? 'Eat raw or cook' : 'Must be cooked';
    parts.push(this.effect(`${how}${each}`, 'dim'));
    this.stat.replaceChildren(...parts);
  }

  private heartRow(label: string, count: number): HTMLElement {
    const row = this.clone('hearts');
    if (label) {
      const name = document.createElement('small');
      name.textContent = label;
      row.append(name);
    }
    for (let left = count; left > 0; left--) {
      const heart = cloneSvgPart(this.root, 'heart', 'InventoryMenu');
      heart.style.setProperty('--fill', String(Math.min(1, left)));
      row.append(heart);
    }
    return row;
  }

  private skippedChip(id: BuffId, reason: string): HTMLElement {
    const chip = this.buffChip(id, `${BUFFS.list[id].name} · ${reason}`);
    chip.classList.add('skipped');
    chip.title = `${String(BUFFS.maxActive)} boosts active: this one is skipped`;
    return chip;
  }

  private buffChip(id: BuffId, text: string): HTMLElement {
    const buff = BUFFS.list[id];
    const chip = this.effect(text, 'buff');
    chip.style.setProperty('--tint', buff.color);
    chip.title = buff.effect;
    const icon = svgElement('svg', { 'aria-hidden': 'true' });
    icon.append(svgElement('use', { href: iconHref(buff.icon) }));
    chip.prepend(icon);
    return chip;
  }

  private effect(text: string, tone: string): HTMLElement {
    const element = this.clone('effect');
    element.textContent = text;
    if (tone === 'dim' || tone === 'warn') element.className = `food-${tone}`;
    else if (tone) element.classList.add(tone);
    return element;
  }

  private say(target: HTMLElement, text: string, tone: string): void {
    target.replaceChildren(this.effect(text, tone));
  }

  private warn(text: string): void {
    this.events.emit('denied');
    this.say(this.stat, text, 'warn');
    window.clearTimeout(this.messageTimer);
    this.messageTimer = window.setTimeout(() => {
      this.messageTimer = 0;
      this.renderHead();
    }, FoodTab.MESSAGE_TIME);
  }

  private static effectOf(dish: Dish): FoodEffect {
    return {
      hearts: dish.hearts,
      stamina: dish.stamina,
      gold: dish.gold,
      refills: dish.refills,
      buffs: dish.buffs,
      name: dish.recipe.name,
    };
  }

  private clickBag(target: Element): boolean {
    const turn = target.closest<HTMLElement>('[data-turn], [data-dot]');
    const pager = turn?.closest<HTMLElement>('[data-pager]');
    if (turn && pager) {
      const id = pager.dataset.pager === 'dish' ? 'dish' : 'ingredient';
      if (turn.dataset.dot === undefined)
        this.pages[id] += Number(turn.dataset.turn);
      else this.pages[id] = Number(turn.dataset.dot);
      this.selected = this.firstOnPage(id);
      this.render();
      return true;
    }
    const chip = target.closest<HTMLElement>('[data-filter]');
    if (chip) {
      this.filter = FoodTab.asFilter(chip.dataset.filter);
      this.pages.ingredient = 0;
      this.selected = 0;
      this.render();
      return true;
    }
    const slot = target.closest<HTMLElement>('[data-pot]');
    if (slot) {
      this.takeOut(Number(slot.dataset.pot));
      return true;
    }
    const tile = target.closest<HTMLElement>('[data-index]');
    if (!tile) return false;
    const index = Number(tile.dataset.index);
    const entry = this.entries[index];
    this.selected = index;
    const action = target.closest<HTMLElement>('[data-tile]')?.dataset.tile;
    if (entry && action === 'eat') this.eat(entry);
    else if (entry?.kind === 'ingredient' && action === 'cook')
      this.add(entry.id);
    else this.activate(index);
    this.render();
    return true;
  }

  private firstOnPage(id: 'ingredient' | 'dish'): number {
    const kind = id === 'dish' ? 'dish' : 'ingredient';
    const list = this.entries.filter((entry) => entry.kind === kind);
    const perPage =
      id === 'dish' || this.inventory.total === 0
        ? FoodTab.COLUMNS
        : FoodTab.COLUMNS * 2;
    const entry = list[this.pages[id] * perPage];
    return entry ? this.entries.indexOf(entry) : this.selected;
  }

  private move(step: number): void {
    if (this.entries.length === 0) return;
    this.selected = Math.max(
      0,
      Math.min(this.entries.length - 1, this.selected + step),
    );
    this.render();
  }

  private activate(index: number): void {
    if (this.served) {
      this.saveDish();
      return;
    }
    const entry = this.entries[index];
    if (!entry) return;
    if (entry.kind === 'ingredient') this.add(entry.id);
    else this.view(this.viewed === entry.stack ? null : entry.stack);
  }

  private view(stack: DishStack | null): void {
    this.viewed = stack;
    this.pot?.showDish(stack ? this.dishModel(stack) : null);
    this.render();
  }

  private add(id: string): void {
    if (this.served || this.isCooking || this.choice) return;
    if (this.inPot.length >= COOKING.potSize) {
      this.warn('The pot is full.');
      return;
    }
    const used = this.inPot.filter((key) => key === id).length;
    if (this.inventory.count(id) - used <= 0) return;
    if (this.viewed) this.view(null);
    let spot = 0;
    while (this.spots.includes(spot)) spot++;
    this.inPot.push(id);
    this.events.emit('potAdded');
    this.spots.push(spot);
    this.pot?.setItems(this.inPot, this.spots);
    this.pot?.drop(spot);
    this.render();
  }

  private takeOut(index: number): void {
    if (this.served || this.isCooking || this.choice) return;
    this.inPot.splice(index, 1);
    this.spots.splice(index, 1);
    this.pot?.setItems(this.inPot, this.spots);
    this.render();
  }

  private clearPot(): void {
    if (this.served || this.isCooking || this.choice) return;
    if (this.inPot.length === 0) return;
    this.inPot.length = 0;
    this.skip.length = 0;
    this.spots.length = 0;
    this.pot?.setItems([], []);
    this.render();
  }

  private cook(): void {
    if (this.served || this.isCooking || this.inPot.length === 0) return;
    if (this.choice) return;
    const options = this.cooking.resolve(this.inPot)?.options ?? [];
    this.skip.length = 0;
    if (options.length > BUFFS.maxPerDish) {
      if (this.viewed) this.view(null);
      this.openChoice(options);
      this.renderPot();
      return;
    }
    this.startCook();
  }

  private startCook(): void {
    if (this.viewed) this.view(null);
    this.isCooking = true;
    this.events.emit('cookStarted');
    this.renderPot();
    const pot = this.cookPot();
    if (pot) pot.cook(this.finishCook);
    else this.finishCook();
  }

  private completeCook(): {
    dish: Dish;
    stack: DishStack;
    isNew: boolean;
  } | null {
    const keys = [...this.inPot];
    const dish = this.cooking.resolve(keys, this.skip);
    this.skip.length = 0;
    this.inPot.length = 0;
    this.spots.length = 0;
    this.pot?.setItems([], []);
    if (!dish) return null;
    this.events.emit('cooked');
    for (const key of keys) this.inventory.remove(key);
    return { dish, ...this.inventory.addDish(dish, keys) };
  }

  private readonly finishCook = (): void => {
    const done = this.completeCook();
    if (!done) {
      this.isCooking = false;
      this.render();
      return;
    }
    const { dish, stack, isNew } = done;
    this.served = stack;
    const icon = this.bakeEntry(stack);
    if (icon) this.preview.bakeNow(icon);
    this.pot?.showDish(this.dishModel(stack), true);
    const card = this.clone('result');
    templatePart(card, '.food-new', HTMLElement, 'InventoryMenu').hidden =
      !isNew;
    templatePart(card, 'h4', HTMLElement, 'InventoryMenu').textContent =
      dish.recipe.name;
    templatePart(card, 'p', HTMLElement, 'InventoryMenu').textContent =
      dish.recipe.text;
    this.fillGains(
      templatePart(card, '.food-gain-lists', HTMLElement, 'InventoryMenu'),
      FoodTab.effectOf(dish),
    );
    this.fillActions(card, stack);
    this.result.replaceChildren(card);
    this.result.classList.remove('bare');
    this.result.classList.add('on');
    this.render();
  };

  private fillActions(card: HTMLElement, stack: DishStack): void {
    const effect = this.cooking.dishEffect(stack);
    const canEat = this.canEat(effect);
    templatePart(
      card,
      '[data-act="eat"]',
      HTMLButtonElement,
      'InventoryMenu',
    ).disabled = !canEat;
    templatePart(
      card,
      '[data-act="save"]',
      HTMLButtonElement,
      'InventoryMenu',
    ).classList.toggle('ghost', canEat);
    const full = templatePart(card, '.food-full', HTMLElement, 'InventoryMenu');
    full.hidden = canEat;
    full.textContent = `${FoodTab.fullText(effect)}. Save this dish and eat it later.`;
  }

  private eatServed(stack: DishStack): void {
    if (!this.canEat(this.cooking.dishEffect(stack))) {
      this.events.emit('denied');
      return;
    }
    this.saveDish();
    this.eat({ kind: 'dish', stack });
  }

  private saveDish(): void {
    if (!this.served) return;
    this.served = null;
    this.isCooking = false;
    this.pot?.showDish(null);
    this.pot?.endCook();
    this.render();
  }

  private eat(entry: BagEntry): void {
    if (this.served || this.isCooking) return;
    if (entry.kind === 'ingredient') {
      if (entry.left <= 0) {
        this.warn('This food is already in the pot');
        return;
      }
      if (!this.cooking.ingredient(entry.id).isRaw) {
        this.warn('Cook this before eating it');
        return;
      }
      const effect = this.cooking.rawEffect(entry.id);
      if (!this.canEat(effect)) {
        this.warn(FoodTab.fullText(effect));
        return;
      }
      this.eatFood(effect);
      this.inventory.remove(entry.id);
    } else {
      const effect = this.cooking.dishEffect(entry.stack);
      if (!this.canEat(effect)) {
        this.warn(FoodTab.fullText(effect));
        return;
      }
      this.eatFood(effect);
      this.inventory.removeDish(entry.stack);
    }
    this.hovered = null;
    this.warn('Eaten.');
  }

  private static ringText(stamina: number): string {
    return FoodTab.RING_NAMES[String(stamina)] ?? String(stamina);
  }

  private static fullText(effect: FoodEffect): string {
    if (Object.keys(effect.buffs).length > 0) return BUFFS.fullText;
    return effect.refills
      ? 'Hearts and stamina are already full'
      : 'Hearts are already full';
  }

  private static asFilter(value: string | undefined): FoodCategory | 'all' {
    const filters: readonly string[] = ['meat', 'fish', 'mush', 'fruit', 'nut'];
    return value && filters.includes(value) ? (value as FoodCategory) : 'all';
  }
}
