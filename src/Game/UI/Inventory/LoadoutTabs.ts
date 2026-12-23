import {
  INVENTORY_ARROWS,
  INVENTORY_COMPANIONS,
  INVENTORY_MENU,
  INVENTORY_OUTFITS,
} from '../../../Config/inventoryMenu';
import { OUTFITS } from '../../../Config/outfits';
import { TRAVEL } from '../../../Config/travel';
import type {
  BakeEntry,
  InventoryCategory,
  InventoryWorld,
  PreviewItem,
} from '../../../Types/inventory';
import type { OutfitId } from '../../../Types/loadout';
import type ItemPreview from './ItemPreview';
import type MenuParts from './MenuParts';
import type PreviewModels from './PreviewModels';

type PickCategory = Extract<
  InventoryCategory,
  'arrows' | 'companions' | 'outfits'
>;

interface PickRow {
  readonly key: string;
  readonly id: string;
  readonly isOwned: boolean;
  readonly isActive: boolean;
  readonly isNew: boolean;
  readonly make: (() => PreviewItem) | null;
}

interface CardView {
  readonly row: PickRow;
  readonly name: string;
  readonly tags: readonly string[];
  readonly state: string;
  readonly stateIcon: string | null;
  readonly body: readonly Node[];
  readonly earn: readonly (Node | string)[];
  readonly actions: readonly HTMLElement[];
}

export default class LoadoutTabs {
  private readonly parts: MenuParts;
  private readonly preview: ItemPreview;
  private readonly models: PreviewModels;
  private tileKeys: string;
  private isFetching: boolean;

  public constructor(
    parts: MenuParts,
    preview: ItemPreview,
    models: PreviewModels,
  ) {
    this.parts = parts;
    this.preview = preview;
    this.models = models;
    this.tileKeys = '';
    this.isFetching = false;
    this.setIcons();
  }

  public count(category: PickCategory): number {
    if (category === 'arrows') return INVENTORY_ARROWS.length;
    if (category === 'companions') return INVENTORY_COMPANIONS.length;
    return INVENTORY_OUTFITS.length;
  }

  public forget(): void {
    this.tileKeys = '';
  }

  public close(world: InventoryWorld): void {
    this.releaseOutfits(world, null);
  }

  public prebake(world: InventoryWorld): void {
    this.preview.enqueue(this.bakeEntries('arrows', world));
    this.preview.enqueue(this.bakeEntries('outfits', world));
    void this.bakeOutfits(world);
  }

  public async bakeOutfits(world: InventoryWorld): Promise<void> {
    if (this.isFetching) return;
    this.isFetching = true;
    for (const outfit of INVENTORY_OUTFITS) {
      const key = `outfits-${outfit.id}`;
      if (this.preview.icon(key)) continue;
      await world.preview.loadOutfit(outfit.id);
      const make = this.outfitMaker(outfit.id, world);
      if (!make) continue;
      this.preview.bakeNow({ key, make });
      this.refreshIcons();
      this.preview.drop(key);
      world.preview.releaseOutfit(outfit.id);
    }
    this.isFetching = false;
  }

  public async outfitIcon(
    id: OutfitId,
    world: InventoryWorld,
  ): Promise<string> {
    const key = `outfits-${id}`;
    const cached = this.preview.icon(key);
    if (cached) return cached;
    await world.preview.loadOutfit(id);
    const make = this.outfitMaker(id, world);
    const icon = make ? this.preview.bakeNow({ key, make }) : '';
    this.preview.drop(key);
    world.preview.releaseOutfit(id);
    return icon;
  }

  public render(
    category: PickCategory,
    world: InventoryWorld,
    selected: number,
  ): void {
    const rows = this.rows(category, world);
    const row = rows[selected];
    this.preview.enqueue(this.bakeEntries(category, world), row?.key ?? null);
    if (category === 'outfits') void this.bakeOutfits(world);
    this.tiles(rows, selected);
    const labels = {
      arrows: 'Arrows',
      companions: 'Companions',
      outfits: 'Outfits',
    } as const;
    this.parts.setTotal(
      labels[category],
      rows.filter((entry) => entry.isOwned).length,
      rows.length,
    );
    if (!row) return;
    if (category === 'arrows') this.card(this.arrowCard(row, world));
    else if (category === 'companions')
      this.card(this.companionCard(row, world));
    else {
      this.card(this.outfitCard(row, world));
      const id = row.id as OutfitId;
      if (!row.make) void this.showWhenLoaded(id, world);
      this.releaseOutfits(world, id);
    }
  }

  public activate(
    category: PickCategory,
    world: InventoryWorld,
    selected: number,
  ): 'map' | null {
    const { loadout } = world;
    if (!loadout) return null;
    if (category === 'arrows') {
      const arrow = INVENTORY_ARROWS[selected];
      if (arrow && loadout.arrows.has(arrow.id))
        world.archery?.setKind(arrow.id);
    } else if (category === 'companions') {
      const companion = INVENTORY_COMPANIONS[selected];
      if (!companion) return null;
      if (companion.id === 'kiro' && !loadout.hasCompanion('kiro'))
        return world.tameableWolf ? 'map' : null;
      if (world.isRiding) return null;
      if (loadout.companion === companion.id) loadout.unequip();
      else loadout.choose(companion.id);
    } else {
      const outfit = INVENTORY_OUTFITS[selected];
      if (outfit) loadout.wear(outfit.id);
    }
    return null;
  }

  public destroy(): void {
    this.preview.offBaked(this.refreshIcons);
  }

  private setIcons(): void {
    for (const companion of INVENTORY_COMPANIONS)
      this.preview.setIcon(`companions-${companion.id}`, companion.icon);
    this.preview.onBaked(this.refreshIcons);
  }

  private rows(category: PickCategory, world: InventoryWorld): PickRow[] {
    const { loadout, preview } = world;
    if (category === 'arrows') {
      return INVENTORY_ARROWS.map((arrow) => ({
        key: `arrows-${arrow.id}`,
        id: arrow.id,
        isOwned: loadout?.arrows.has(arrow.id) ?? false,
        isActive: world.archery?.kind === arrow.id,
        isNew: loadout?.isFresh('arrows', arrow.id) ?? false,
        make: preview.arrowKit
          ? () =>
              this.models.arrow(LoadoutTabs.need(preview.arrowKit), arrow.id)
          : null,
      }));
    }
    if (category === 'companions') {
      return INVENTORY_COMPANIONS.map(({ id }) => ({
        key: `companions-${id}`,
        id,
        isOwned: loadout?.hasCompanion(id) ?? false,
        isActive: loadout?.companion === id,
        isNew: loadout?.isFresh('companions', id) ?? false,
        make: this.companionMaker(id, world),
      }));
    }
    return INVENTORY_OUTFITS.map((outfit) => {
      const isOwned = loadout?.hasOutfit(outfit.id) ?? false;
      const isActive = loadout?.outfit === outfit.id;
      return {
        key: `outfits-${outfit.id}`,
        id: outfit.id,
        isOwned,
        isActive,
        isNew: loadout?.isFresh('outfits', outfit.id) ?? false,
        make: this.outfitMaker(outfit.id, world),
      };
    });
  }

  private companionMaker(
    id: string,
    world: InventoryWorld,
  ): (() => PreviewItem) | null {
    const { mavi, reva, shio, wolf, horo, kuma, coat } = world.preview;
    if (!mavi || !reva || !shio || !wolf || !horo || !kuma || !coat)
      return null;
    const companion = INVENTORY_COMPANIONS.find((entry) => entry.id === id);
    if (!companion) return null;
    return () =>
      this.models.companion(companion.id, {
        mavi,
        reva,
        shio,
        wolf,
        horo,
        kuma,
        coat,
      });
  }

  private outfitMaker(
    id: OutfitId,
    world: InventoryWorld,
  ): (() => PreviewItem) | null {
    const { inyo, baseMaps } = world.preview;
    if (!inyo || !world.preview.hasOutfitTexture(id)) return null;
    return () =>
      this.models.player(inyo, baseMaps, world.preview.outfitTexture(id));
  }

  private bakeEntries(
    category: PickCategory,
    world: InventoryWorld,
  ): BakeEntry[] {
    if (category === 'companions') return [];
    const entries: BakeEntry[] = [];
    for (const row of this.rows(category, world))
      if (row.make) entries.push({ key: row.key, make: row.make });
    return entries;
  }

  private async showWhenLoaded(
    id: OutfitId,
    world: InventoryWorld,
  ): Promise<void> {
    await world.preview.loadOutfit(id);
    const make = this.outfitMaker(id, world);
    if (make) this.preview.show(`outfits-${id}`, make);
  }

  private releaseOutfits(world: InventoryWorld, keep: OutfitId | null): void {
    for (const outfit of INVENTORY_OUTFITS) {
      const key = `outfits-${outfit.id}`;
      if (outfit.id === keep || this.preview.isShowing(key)) continue;
      this.preview.drop(key);
      world.preview.releaseOutfit(outfit.id);
    }
  }

  private tiles(rows: readonly PickRow[], selected: number): void {
    const { parts } = this;
    const keys = rows
      .map(
        (row) =>
          `${row.key}:${String(row.isActive)}${String(row.isNew)}${String(row.isOwned)}`,
      )
      .join(',');
    if (keys === this.tileKeys && parts.list.firstElementChild) {
      this.select(selected);
      return;
    }
    this.tileKeys = keys;
    parts.list.className = 'inventory-list';
    const grid = parts.clone('grid');
    rows.forEach((row, index) => {
      const tile = parts.clone('tile');
      tile.dataset.index = String(index);
      tile.dataset.key = row.key;
      tile.classList.toggle('selected', index === selected);
      tile.classList.toggle('locked', !row.isOwned);
      this.setIcon(tile);
      if (row.isActive) tile.append(parts.clone('equipped'));
      if (row.isNew) tile.append(parts.clone('new'));
      if (!row.isOwned) tile.append(parts.svg('lock'));
      grid.append(tile);
    });
    for (let i = rows.length; i < INVENTORY_MENU.gridSlots; i++)
      grid.append(parts.clone('empty-tile'));
    parts.list.replaceChildren(grid);
  }

  private select(selected: number): void {
    for (const tile of this.parts.list.querySelectorAll<HTMLElement>(
      '.inventory-tile[data-index]',
    )) {
      tile.classList.toggle(
        'selected',
        Number(tile.dataset.index) === selected,
      );
    }
  }

  private readonly refreshIcons = (): void => {
    for (const tile of this.parts.list.querySelectorAll<HTMLElement>(
      '.inventory-tile[data-key]',
    ))
      this.setIcon(tile);
  };

  private setIcon(tile: HTMLElement): void {
    const placeholder = tile.querySelector('.inventory-placeholder');
    const source = this.preview.icon(tile.dataset.key ?? '');
    if (!placeholder || !source) return;
    const image = this.parts.clone('tile-image');
    if (image instanceof HTMLImageElement) image.src = source;
    placeholder.replaceWith(image);
  }

  private card(view: CardView): void {
    const { parts, preview } = this;
    const { row } = view;
    const card = parts.fragment('detail');
    parts.text(card, 'h3', view.name);
    parts.fillState(
      parts.find(card, '.inventory-state'),
      view.state,
      view.stateIcon,
      !row.isOwned,
    );
    parts
      .find(card, '.inventory-tags')
      .replaceChildren(...parts.tagsOf(view.tags));
    const text = parts.find(card, '.inventory-text');
    text.replaceWith(...view.body);
    parts.find(card, '.inventory-earn').replaceChildren(...view.earn);
    parts.find(card, '.inventory-actions').replaceChildren(...view.actions);
    parts.setHead('', []);
    preview.mount(parts.view, parts.detail);
    parts.detail.replaceChildren(card);
    if (row.make) preview.show(row.key, row.make);
    else preview.clear();
    preview.start();
  }

  private paragraph(...content: (Node | string)[]): HTMLElement {
    const paragraph = document.createElement('p');
    paragraph.append(...content);
    return paragraph;
  }

  private earnLine(
    title: string,
    ...rest: (Node | string)[]
  ): (Node | string)[] {
    const bold = this.parts.clone('earn-title');
    bold.textContent = title;
    return [bold, ' · ', ...rest];
  }

  private arrowCard(row: PickRow, world: InventoryWorld): CardView {
    const arrow = LoadoutTabs.need(
      INVENTORY_ARROWS.find((entry) => entry.id === row.id),
    );
    const hasBow = world.loadout?.gear.has('bow') ?? false;
    const note =
      row.isOwned && hasBow
        ? [' Hold ', this.parts.gem('V'), ' with the bow out to change arrows.']
        : [];
    const { needsBow } = INVENTORY_MENU;
    return {
      row,
      name: arrow.name,
      tags: ['Arrow', arrow.id === 'basic' ? 'Starting' : 'Special'],
      state: row.isOwned ? '' : 'Locked',
      stateIcon: row.isOwned ? null : 'lock',
      body: [this.paragraph(arrow.blurb, ...note)],
      earn: !row.isOwned
        ? this.earnLine('How to unlock', arrow.earn)
        : hasBow
          ? []
          : this.earnLine(needsBow.title, needsBow.text),
      actions:
        row.isOwned && world.loadout
          ? [
              this.parts.button(
                row.isActive ? '✓ Equipped' : 'Equip',
                'wear',
                row.isActive ? null : 'Enter',
                row.isActive,
              ),
            ]
          : [],
    };
  }

  private companionCard(row: PickRow, world: InventoryWorld): CardView {
    const { parts } = this;
    const companion = LoadoutTabs.need(
      INVENTORY_COMPANIONS.find((entry) => entry.id === row.id),
    );
    const isLocked = world.loadout?.isLocked ?? false;
    const isBlocked =
      row.isOwned &&
      !row.isActive &&
      !(world.loadout?.canChoose(companion.id) ?? false);
    const abilities = parts.clone('abilities');
    abilities.classList.toggle('locked', !row.isOwned);
    for (const ability of companion.abilities) {
      const line = parts.clone('ability');
      parts.setUse(line, ability.icon);
      parts.text(line, 'b', ability.name);
      const key = parts.find(line, '.ability-key');
      if (ability.key) key.replaceChildren(parts.gem(ability.key), ' ');
      else key.remove();
      parts.text(line, '.ability-line', ability.line);
      abilities.append(line);
    }
    const tags = ['Companion', companion.kind];
    if (!row.isOwned && companion.id === 'kiro') tags.push('Not tamed');
    let state = '';
    let stateIcon: string | null = null;
    if (!row.isOwned) {
      state = 'Locked';
      stateIcon = 'lock';
    } else if (isBlocked) {
      state = 'Choose tomorrow';
      stateIcon = 'lock';
    } else if (!row.isActive) {
      state = 'Available today';
      stateIcon = 'eye-open';
    }
    const activeName =
      INVENTORY_COMPANIONS.find((entry) => entry.id === world.loadout?.today)
        ?.name ?? 'Your companion';
    let earn: (Node | string)[];
    let actions: HTMLElement[] = [];
    if (row.isOwned) {
      let rule: string;
      if (row.isActive) {
        rule = world.isRiding
          ? `Get off ${activeName} first.`
          : isLocked
            ? 'You can change companion tomorrow, or unequip any time.'
            : 'You can change companion once today, or unequip any time.';
      } else if (isBlocked) {
        rule = `You chose ${activeName} today. Choose again tomorrow.`;
      } else if (world.isRiding) {
        rule = `Get off ${activeName} first.`;
      } else if (world.loadout?.today === companion.id) {
        rule = 'You can equip this companion again any time.';
      } else {
        rule = isLocked
          ? 'New companions can be equipped right away.'
          : 'Your choice stays until tomorrow.';
      }
      earn = this.earnLine('One companion per day', rule);
      const label = row.isActive ? 'Unequip' : isBlocked ? 'Tomorrow' : 'Equip';
      const isOff = isBlocked || world.isRiding;
      actions = [parts.button(label, 'wear', isOff ? null : 'Enter', isOff)];
    } else {
      const isKiro = companion.id === 'kiro';
      const wolfNote: Node[] = [];
      if (isKiro && world.tameableWolf) {
        const hot = parts.clone('earn-note');
        hot.classList.add('hot');
        hot.textContent = 'A hurt wolf is marked on your map.';
        wolfNote.push(hot);
        actions = [parts.button('Show on map', 'wolf-map', 'Enter')];
      }
      earn = this.earnLine(
        isKiro ? 'How to tame' : 'How to unlock',
        companion.earn,
        ...this.travelNote(companion.id, world),
        ...wolfNote,
      );
    }
    return {
      row,
      name: companion.name,
      tags,
      state,
      stateIcon,
      body: [this.paragraph(companion.personality), abilities],
      earn,
      actions,
    };
  }

  private outfitCard(row: PickRow, world: InventoryWorld): CardView {
    const id = row.id as OutfitId;
    const outfit = LoadoutTabs.need(
      INVENTORY_OUTFITS.find((entry) => entry.id === id),
    );
    const isWearing = row.isActive;
    const text = outfit.text;
    let actions: HTMLElement[] = [];
    if (row.isOwned)
      actions = [
        this.parts.button(
          isWearing ? '✓ Wearing' : 'Wear',
          'wear',
          isWearing ? null : 'Enter',
          isWearing,
        ),
      ];
    else if (outfit.tag === 'Event' || outfit.tag === 'Season')
      actions = [this.parts.button('Calendar', 'calendar', null, false, true)];
    return {
      row,
      name: OUTFITS[id].name,
      tags: ['Outfit', outfit.tag],
      state: row.isOwned ? '' : 'Locked',
      stateIcon: row.isOwned ? null : 'lock',
      body: [this.paragraph(text)],
      earn: row.isOwned
        ? []
        : this.earnLine(
            'How to unlock',
            outfit.earn,
            ...this.eventNote(id, world),
            ...this.travelNote(id, world),
          ),
      actions,
    };
  }

  private travelNote(id: string, world: InventoryWorld): HTMLElement[] {
    const goal = TRAVEL.milestones.find((milestone) => milestone.id === id);
    if (!goal) return [];
    const done = world.travel.saveState[goal.field];
    const left = goal.metres - Math.min(done, goal.metres);
    const share = Math.min(100, (done / goal.metres) * 100);
    const distance =
      left < 1000
        ? `${String(Math.ceil(left))} m`
        : `${(left / 1000).toFixed(1)} km`;
    const bar = this.parts.clone('progress');
    bar.style.setProperty('--progress', `${share.toFixed(1)}%`);
    this.parts.text(
      bar,
      'em',
      `${distance} ${goal.field === 'swum' ? 'to swim' : 'to go'}`,
    );
    return [bar];
  }

  private eventNote(id: OutfitId, world: InventoryWorld): HTMLElement[] {
    if (id !== 'bloodmoon' && id !== 'aurora') return [];
    const days = world.calendar.daysUntil(
      id === 'bloodmoon' ? 'bloodMoon' : 'aurora',
    );
    if (days === null) return [];
    const note = this.parts.clone('earn-note');
    note.classList.toggle('hot', days === 0);
    const when =
      days === 0
        ? 'tonight'
        : days === 1
          ? 'tomorrow'
          : `in ${String(days)} days`;
    note.textContent = `${id === 'bloodmoon' ? 'Blood moon' : 'Aurora'} ${when}`;
    return [note];
  }

  private static need<Value>(value: Value | undefined | null): Value {
    if (value === undefined || value === null)
      throw new Error('InventoryMenu entry is missing');
    return value;
  }
}
