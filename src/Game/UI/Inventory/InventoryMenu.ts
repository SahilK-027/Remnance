import './inventoryMenu.scss';
import {
  INVENTORY_CATEGORIES,
  INVENTORY_MENU,
} from '../../../Config/inventoryMenu';
import type { BuffFit, BuffTimes } from '../../../Types/buffs';
import type {
  DishStack,
  FoodEffect,
  InventoryCategory,
  InventoryMenuEvents,
  InventoryWorld,
  PickCategory,
} from '../../../Types/inventory';
import type { OutfitId } from '../../../Types/loadout';
import EventEmitter from '../../Core/EventEmitter';
import type Cooking from '../../Systems/Inventory/Cooking';
import type Inventory from '../../Systems/Inventory/Inventory';
import type Album from '../../Systems/Photo/Album';
import { linkIcons } from '../../Utils/icons';
import { stepRow } from '../../Utils/stepRow';
import { elementFromTemplate } from '../../Utils/template';
import AlbumTab from './AlbumTab';
import FoodTab from './FoodTab';
import GuideTab from './GuideTab';
import ItemPreview from './ItemPreview';
import template from './inventoryMenu.html?raw';
import JourneyTab from './JourneyTab';
import LoadoutTabs from './LoadoutTabs';
import MenuParts from './MenuParts';
import PreviewModels from './PreviewModels';

export default class InventoryMenu {
  private readonly element: HTMLElement;
  private readonly parts: MenuParts;
  private readonly when: HTMLElement;
  private readonly hearts: HTMLElement;
  private readonly selectAction: HTMLElement;
  private readonly selectLabel: HTMLElement;
  private readonly categories: HTMLElement[];
  private readonly food: FoodTab;
  private readonly journey: JourneyTab;
  private readonly guide: GuideTab;
  private readonly albumTab: AlbumTab;
  private readonly loadout: LoadoutTabs;
  private readonly preview: ItemPreview;
  private readonly inventory: Inventory;
  private readonly album: Album;
  private readonly selected: Map<InventoryCategory, number>;
  private readonly world: () => InventoryWorld;
  private vitals: { hearts: number; max: number; gold: number };
  private category: number;
  private viewed: PickCategory | null;
  private isOpenValue: boolean;
  private isPrebaked: boolean;

  public readonly events: EventEmitter<InventoryMenuEvents>;

  public constructor(
    inventory: Inventory,
    cooking: Cooking,
    album: Album,
    player: {
      canEat: (food: FoodEffect) => boolean;
      eat: (food: FoodEffect) => void;
      fitBuffs: (times: BuffTimes) => BuffFit;
    },
    world: () => InventoryWorld,
  ) {
    this.element = elementFromTemplate(template, 'InventoryMenu');
    this.parts = new MenuParts(this.element);
    this.when = this.parts.find(this.element, '.inventory-when');
    this.hearts = this.parts.find(this.element, '.inventory-vitals');
    this.selectAction = this.parts.find(this.element, '.inventory-select');
    this.selectLabel = this.parts.find(this.element, '.inventory-select-label');
    this.inventory = inventory;
    this.album = album;
    this.world = world;
    this.selected = new Map();
    this.vitals = { hearts: 0, max: 0, gold: 0 };
    this.category = 0;
    this.viewed = null;
    this.isOpenValue = false;
    this.isPrebaked = false;
    this.events = new EventEmitter();
    this.preview = new ItemPreview();
    const models = new PreviewModels();
    this.food = new FoodTab({
      root: this.element,
      preview: this.preview,
      models,
      sources: () => this.world().preview,
      inventory,
      cooking,
      canEat: player.canEat,
      fitBuffs: player.fitBuffs,
      eat: player.eat,
      events: this.events,
    });
    this.journey = new JourneyTab(this.parts);
    this.guide = new GuideTab(this.parts);
    this.albumTab = new AlbumTab(this.parts, album);
    this.loadout = new LoadoutTabs(this.parts, this.preview, models);
    this.categories = this.buildCategories();
    linkIcons(this.element);
    this.setListeners();
    document.body.appendChild(this.element);
  }

  public get isOpen(): boolean {
    return this.isOpenValue;
  }

  public show(category: InventoryCategory | null = null): void {
    if (category)
      this.category = Math.max(
        0,
        INVENTORY_CATEGORIES.findIndex((entry) => entry.id === category),
      );
    if (this.isOpenValue) {
      this.render();
      return;
    }
    this.isOpenValue = true;
    this.element.classList.add('open');
    document.body.classList.add('menu-open');
    window.addEventListener('keydown', this.onKey, true);
    this.inventory.events.on('change', this.onChange);
    this.album.events.on('changed', this.onAlbum);
    this.render();
    if (!this.isPrebaked) {
      this.isPrebaked = true;
      this.loadout.prebake(this.world());
    }
    this.events.emit('opened');
  }

  public bakeOutfits(onProgress: (share: number) => void): Promise<void> {
    return this.loadout.bakeOutfits(this.world(), onProgress);
  }

  public warmUpFood(): Promise<void> {
    return this.food.warmUp();
  }

  public outfitIcon(id: OutfitId): Promise<string> {
    return this.loadout.outfitIcon(id, this.world());
  }

  public dishIcon(stack: DishStack): string {
    return this.food.dishIcon(stack);
  }

  public hide(): void {
    if (!this.isOpenValue) return;
    this.isOpenValue = false;
    this.preview.stop();
    this.food.close();
    this.albumTab.close();
    this.leaveViewed(null);
    this.loadout.close(this.world());
    this.element.classList.remove('open');
    document.body.classList.remove('menu-open');
    window.removeEventListener('keydown', this.onKey, true);
    this.inventory.events.off('change', this.onChange);
    this.album.events.off('changed', this.onAlbum);
    this.events.emit('closed');
  }

  public setVitals(hearts: number, max: number, gold: number): void {
    this.vitals = { hearts, max, gold };
    if (this.isOpenValue) this.render();
  }

  public destroy(): void {
    this.hide();
    this.loadout.destroy();
    this.food.destroy();
    this.albumTab.destroy();
    this.preview.destroy();
    this.events.destroy();
    this.element.remove();
  }

  private get categoryId(): InventoryCategory {
    return INVENTORY_CATEGORIES[this.category]?.id ?? 'journey';
  }

  private get columns(): number {
    switch (this.categoryId) {
      case 'journey':
      case 'guide':
      case 'weapons':
        return 1;
      case 'album':
        return INVENTORY_MENU.albumColumns;
      case 'food':
      case 'companions':
        return INVENTORY_MENU.gridColumns;
      case 'outfits':
        return INVENTORY_MENU.outfitColumns;
    }
  }

  private buildCategories(): HTMLElement[] {
    const bar = this.parts.find(this.element, '.inventory-categories');
    const buttons = INVENTORY_CATEGORIES.map((category, index) => {
      const button = this.parts.clone('category');
      button.dataset.category = String(index);
      button.title = category.label;
      button.setAttribute('aria-label', category.label);
      this.parts.setUse(button, category.icon);
      return button;
    });
    bar.replaceChildren(...buttons);
    return buttons;
  }

  private setListeners(): void {
    this.element.addEventListener('click', this.onClick);
    this.element.addEventListener('mouseover', this.onHover);
    this.element.addEventListener('mouseout', this.onHover);
    this.element.addEventListener('mousedown', (event) => {
      event.stopPropagation();
    });
  }

  private count(world: InventoryWorld): number {
    const id = this.categoryId;
    if (id === 'journey') return this.journey.count(world);
    if (id === 'guide') return this.guide.count();
    if (id === 'album') return this.albumTab.count();
    if (id === 'food') return 0;
    return this.loadout.count(id);
  }

  private selection(world: InventoryWorld): number {
    const count = this.count(world);
    const index = Math.min(
      this.selected.get(this.categoryId) ?? 0,
      Math.max(0, count - 1),
    );
    this.selected.set(this.categoryId, index);
    return index;
  }

  private render(): void {
    const world = this.world();
    const id = this.categoryId;
    const category = INVENTORY_CATEGORIES[this.category];
    this.element.dataset.category = id;
    const hasView = InventoryMenu.isPick(id);
    this.element.classList.toggle('has-view', hasView);
    if (!hasView) this.preview.stop();
    this.leaveViewed(hasView ? id : null);
    this.categories.forEach((button, index) => {
      button.classList.toggle('active', index === this.category);
      const entry = INVENTORY_CATEGORIES[index]?.id;
      button.classList.toggle(
        'has-new',
        entry !== undefined &&
          InventoryMenu.isPick(entry) &&
          index !== this.category &&
          InventoryMenu.hasFresh(entry, world),
      );
    });
    this.when.textContent = this.whenText(world);
    this.parts.heading.textContent = category?.label ?? '';
    this.hearts.replaceChildren();
    const verb = category?.verb ?? null;
    this.selectAction.style.display = verb ? '' : 'none';
    this.selectAction.dataset.act = verb && id !== 'food' ? 'wear' : '';
    this.selectLabel.textContent = verb ?? 'Select';
    const selected = this.selection(world);
    if (id !== 'food') this.food.pause();
    if (id !== 'album') this.albumTab.close();
    if (id === 'journey') this.journey.render(world, selected);
    else if (id === 'guide') this.guide.render(world, selected);
    else if (id === 'album') this.albumTab.render(selected);
    else if (id === 'food') {
      this.parts.total.replaceChildren();
      this.food.render();
      this.renderHearts();
    } else {
      this.loadout.render(id, world, selected);
      const canUse = this.element.querySelector(
        '.inventory-actions button:not(:disabled)',
      );
      if (!canUse) this.selectAction.style.display = 'none';
    }
  }

  private leaveViewed(next: PickCategory | null): void {
    const { loadout } = this.world();
    if (this.viewed && this.viewed !== next) {
      loadout?.markSeen(this.viewed);
      if (this.viewed === 'weapons') loadout?.markSeen('arrows');
      if (this.viewed === 'outfits') loadout?.markSeen('masks');
      this.loadout.forget();
    }
    this.viewed = next;
  }

  private renderHearts(): void {
    const { hearts, max, gold } = this.vitals;
    const row: SVGSVGElement[] = [];
    for (let slot = 0; slot < max; slot++)
      row.push(this.heart(Math.min(1, Math.max(0, hearts - slot)), false));
    if (gold > 0) row.push(this.heart(Math.min(1, gold), true));
    const strip = this.parts.clone('hearts');
    strip.replaceChildren(...row);
    this.hearts.replaceChildren(strip);
  }

  private heart(fill: number, isGold: boolean): SVGSVGElement {
    const heart = this.parts.svg('heart');
    heart.style.setProperty('--fill', String(fill));
    heart.classList.toggle('gold', isGold);
    heart.classList.toggle('empty', fill <= 0);
    return heart;
  }

  private whenText(world: InventoryWorld): string {
    const season = INVENTORY_MENU.seasonNames[world.calendar.season];
    const day = `${season} · day ${String(world.calendar.dayInSeason)}`;
    return world.clockText ? `${day} · ${world.clockText}` : day;
  }

  private goCategory(index: number): void {
    const count = INVENTORY_CATEGORIES.length;
    this.category = (index + count) % count;
    this.render();
  }

  private select(index: number): void {
    if (this.selected.get(this.categoryId) !== index)
      this.loadout.resetVariant();
    this.selected.set(this.categoryId, index);
    this.render();
  }

  private turnVariant(step: number): void {
    if (this.categoryId !== 'weapons') return;
    const world = this.world();
    this.loadout.turnVariant(world, this.selection(world), step);
    this.render();
  }

  private activate(): void {
    const id = this.categoryId;
    if (id === 'album') {
      this.albumTab.toggleLarge();
      return;
    }
    const world = this.world();
    if (!InventoryMenu.isPick(id)) return;
    if (this.loadout.activate(id, world, this.selection(world)) === 'map')
      this.showWolf(world);
    else this.render();
  }

  private showWolf(world: InventoryWorld): void {
    if (!world.tameableWolf) return;
    this.hide();
    this.events.emit('showOnMap', world.tameableWolf);
  }

  private jump(target: 'map' | 'system'): void {
    this.hide();
    this.events.emit('jump', target);
  }

  private readonly onChange = (): void => {
    this.render();
  };

  private readonly onAlbum = (): void => {
    if (this.categoryId === 'album') this.render();
  };

  private readonly onClick = (event: MouseEvent): void => {
    if (!(event.target instanceof Element)) return;
    const target = event.target;
    const category = target.closest<HTMLElement>('.inventory-category');
    if (category) {
      this.goCategory(Number(category.dataset.category));
      return;
    }
    const jump = target.closest<HTMLElement>('[data-jump]')?.dataset.jump;
    if (jump === 'map' || jump === 'system') {
      this.jump(jump);
      return;
    }
    const world = this.world();
    if (this.categoryId === 'food') {
      if (this.food.click(target)) this.renderHearts();
      return;
    }
    if (this.categoryId === 'album' && this.albumTab.click(target)) {
      const tile = target.closest<HTMLElement>('[data-index]');
      if (tile) this.select(Number(tile.dataset.index));
      else this.render();
      return;
    }
    const action = target.closest<HTMLElement>('[data-act]')?.dataset.act;
    if (action === 'map') {
      this.hide();
      this.events.emit('showOnMap', null);
      return;
    }
    if (action === 'quest-map') {
      const spot = this.journey.questSpot(world, this.selection(world));
      if (!spot) return;
      this.hide();
      this.events.emit('showOnMap', spot);
      return;
    }
    if (action === 'calendar') {
      this.hide();
      this.events.emit('calendar');
      return;
    }
    if (action === 'wolf-map') {
      this.showWolf(world);
      return;
    }
    if (action === 'wear') {
      this.activate();
      return;
    }
    if (this.categoryId === 'journey' && this.journey.track(target, world)) {
      this.render();
      return;
    }
    if (
      this.categoryId === 'guide' &&
      this.guide.click(target, this.selection(world))
    ) {
      this.render();
      return;
    }
    const variant = target.closest<HTMLElement>('[data-variant]');
    if (variant) {
      this.loadout.showVariant(Number(variant.dataset.variant));
      this.render();
      return;
    }
    const item = target.closest<HTMLElement>('[data-index]');
    if (!item) return;
    const index = Number(item.dataset.index);
    if (this.selection(world) === index) this.activate();
    else this.select(index);
  };

  private readonly onHover = (event: MouseEvent): void => {
    if (this.categoryId !== 'food') return;
    const target =
      event.type === 'mouseover' && event.target instanceof Element
        ? event.target
        : null;
    this.food.hover(target);
  };

  private readonly onKey = (event: KeyboardEvent): void => {
    if (event.target instanceof HTMLInputElement) return;
    event.stopImmediatePropagation();
    if (event.repeat) return;
    if (this.albumTab.isLarge) {
      this.albumTab.toggleLarge();
      event.preventDefault();
      return;
    }
    if (this.categoryId === 'food' && this.food.key(event.code)) {
      this.renderHearts();
      event.preventDefault();
      return;
    }
    if (this.categoryId === 'album' && this.albumTab.key(event.code)) {
      this.render();
      event.preventDefault();
      return;
    }
    const world = this.world();
    const count = this.count(world);
    const { columns } = this;
    const move = (step: number): void => {
      if (count > 0)
        this.select(
          Math.max(0, Math.min(count - 1, this.selection(world) + step)),
        );
    };
    const moveRow = (step: 1 | -1): void => {
      const id = this.categoryId;
      const groups = InventoryMenu.isPick(id)
        ? this.loadout.groups(id)
        : [count];
      if (count > 0)
        this.select(stepRow(this.selection(world), step, columns, groups));
    };
    switch (event.code) {
      case 'Escape':
      case 'KeyI':
        this.hide();
        break;
      case 'Tab':
        this.goCategory(this.category + (event.shiftKey ? -1 : 1));
        break;
      case 'KeyQ':
        this.jump('map');
        break;
      case 'KeyE':
        this.jump('system');
        break;
      case 'ArrowRight':
      case 'KeyD':
        if (columns === 1) this.turnVariant(1);
        else move(1);
        break;
      case 'ArrowLeft':
      case 'KeyA':
        if (columns === 1) this.turnVariant(-1);
        else move(-1);
        break;
      case 'ArrowDown':
      case 'KeyS':
        moveRow(1);
        break;
      case 'ArrowUp':
      case 'KeyW':
        moveRow(-1);
        break;
      case 'Enter':
      case 'Space':
        this.activate();
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  private static isPick(id: InventoryCategory): id is PickCategory {
    return id === 'weapons' || id === 'companions' || id === 'outfits';
  }

  private static hasFresh(
    category: PickCategory,
    { loadout }: InventoryWorld,
  ): boolean {
    if (!loadout) return false;
    return (
      loadout.hasFresh(category) ||
      (category === 'weapons' && loadout.hasFresh('arrows')) ||
      (category === 'outfits' && loadout.hasFresh('masks'))
    );
  }
}
