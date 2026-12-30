import { BATS } from '../../../Config/bats';
import { BEES } from '../../../Config/bees';
import { BONE } from '../../../Config/bone';
import { CHESTS } from '../../../Config/chests';
import { DEER } from '../../../Config/deer';
import { HERONS } from '../../../Config/herons';
import { KEY_BINDINGS } from '../../../Config/input';
import {
  INVENTORY_ARROWS,
  INVENTORY_COMPANIONS,
  INVENTORY_MENU,
  INVENTORY_OUTFITS,
  INVENTORY_WEAPONS,
} from '../../../Config/inventoryMenu';
import { MASKS } from '../../../Config/masks';
import { OUTFITS } from '../../../Config/outfits';
import { REGIONS } from '../../../Config/regions';
import { STICK } from '../../../Config/stick';
import { SWORD } from '../../../Config/sword';
import { TRAVEL } from '../../../Config/travel';
import { WOLVES } from '../../../Config/wolves';
import type { ArrowKind } from '../../../Types/archery';
import type {
  ArrowInfo,
  BakeEntry,
  InventoryWorld,
  PickCategory,
  PreviewItem,
} from '../../../Types/inventory';
import type { OutfitId } from '../../../Types/loadout';
import type { MaskId } from '../../../Types/masks';
import type { StickLevel } from '../../../Types/stick';
import type { SwordWield } from '../../../Types/sword';
import { keyLabel } from '../../Utils/keyLabel';
import type ItemPreview from './ItemPreview';
import type MenuParts from './MenuParts';
import type PreviewModels from './PreviewModels';

interface PickRow {
  readonly key: string;
  readonly id: string;
  readonly isOwned: boolean;
  readonly isActive: boolean;
  readonly isNew: boolean;
  readonly make: (() => PreviewItem) | null;
  readonly note?: string; // small line on a weapon
}

interface CardView {
  readonly row: PickRow;
  readonly name: string;
  readonly kind: string;
  readonly body: readonly Node[];
  readonly earn: readonly (Node | string)[];
  readonly actions: readonly HTMLElement[];
}

type PreyHits = readonly [string, readonly (Node | string)[]];

export default class LoadoutTabs {
  private readonly parts: MenuParts;
  private readonly preview: ItemPreview;
  private readonly models: PreviewModels;
  private readonly maskViews: Set<string>; // previews of Inyo in a mask, kept until another is shown
  private tileKeys: string;
  private isFetching: boolean;
  private wanted: string | null; // preview waiting for its outfit texture
  private tried: OutfitId | null; // outfit selected last, masks are shown on it
  private variant: number | null; // stick shape or arrow picked under the weapon, null shows the weapon as it is

  public constructor(
    parts: MenuParts,
    preview: ItemPreview,
    models: PreviewModels,
  ) {
    this.parts = parts;
    this.preview = preview;
    this.models = models;
    this.maskViews = new Set();
    this.tileKeys = '';
    this.isFetching = false;
    this.wanted = null;
    this.tried = null;
    this.variant = null;
    this.setIcons();
  }

  public count(category: PickCategory): number {
    if (category === 'weapons') return INVENTORY_WEAPONS.length;
    if (category === 'companions') return INVENTORY_COMPANIONS.length;
    return INVENTORY_OUTFITS.length + MASKS.list.length;
  }

  public groups(category: PickCategory): readonly number[] {
    return category === 'outfits'
      ? [INVENTORY_OUTFITS.length, MASKS.list.length]
      : [this.count(category)];
  }

  public forget(): void {
    this.tileKeys = '';
    this.variant = null;
  }

  public resetVariant(): void {
    this.variant = null;
  }

  public showVariant(index: number): void {
    this.variant = index;
  }

  public turnVariant(
    { loadout, archery }: InventoryWorld,
    selected: number,
    step: number,
  ): void {
    const { variant } = this;
    const id = INVENTORY_WEAPONS[selected]?.id;
    if (!id || id === 'sword' || id === 'bone') return;
    const isStick = id === 'stick';
    const last = (isStick ? STICK.levels : INVENTORY_ARROWS).length - 1;
    const now = isStick
      ? Math.max(0, loadout?.stickLevel ?? 0)
      : INVENTORY_ARROWS.findIndex((arrow) => arrow.id === archery?.kind);
    const isFirstArrow = !isStick && variant === null;
    const next = isFirstArrow ? now : (variant ?? now) + step;
    this.variant = Math.max(0, Math.min(last, next));
  }

  public close(world: InventoryWorld): void {
    this.wanted = null;
    this.variant = null;
    this.releaseOutfits(world, this.tried);
  }

  public prebake(world: InventoryWorld): void {
    this.preview.enqueue(this.bakeEntries('outfits', world));
    void this.bakeOutfits(world);
  }

  public async bakeOutfits(
    world: InventoryWorld,
    onProgress?: (share: number) => void,
  ): Promise<void> {
    if (this.isFetching) return;
    this.isFetching = true;
    for (const [i, outfit] of INVENTORY_OUTFITS.entries()) {
      onProgress?.(i / INVENTORY_OUTFITS.length);
      const key = `outfits-${outfit.id}`;
      if (this.preview.icon(key)) continue;
      await world.preview.loadOutfit(outfit.id);
      const make = this.outfitMaker(outfit.id, world);
      if (!make) continue;
      this.preview.bakeNow({ key, make });
      this.refreshIcons();
      this.preview.drop(key);
      if (outfit.id !== this.tried) world.preview.releaseOutfit(outfit.id);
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
    if (id !== this.tried) world.preview.releaseOutfit(id);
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
    this.tiles(rows, selected, category);
    this.parts.setTotal(
      '',
      rows.filter((entry) => entry.isOwned).length,
      rows.length,
    );
    if (!row) return;
    if (category !== 'weapons') this.parts.strip.replaceChildren();
    this.wanted = null;
    if (category === 'weapons') this.renderWeapon(row, world);
    else if (category === 'companions')
      this.card(this.companionCard(row, world));
    else if (row.key.startsWith('masks-')) this.renderMask(row, world);
    else {
      const id = row.id as OutfitId;
      this.tried = id;
      this.card(this.outfitCard(row, world));
      this.dropMaskViews(null);
      if (!row.make)
        void this.showWhenLoaded(row.key, id, world, () =>
          this.outfitMaker(id, world),
        );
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
    if (category === 'weapons') {
      this.useWeapon(world, selected);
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
      const mask = MASKS.list[selected - INVENTORY_OUTFITS.length];
      if (outfit) loadout.wear(outfit.id);
      else if (mask)
        loadout.wearMask(loadout.mask === mask.id ? null : mask.id);
    }
    return null;
  }

  public destroy(): void {
    this.preview.offBaked(this.refreshIcons);
  }

  private setIcons(): void {
    this.preview.setIcon('weapons-sword', CHESTS.cards.sword.art);
    this.preview.setIcon('weapons-bow', CHESTS.cards.bow.art);
    this.preview.setIcon('weapons-bone', BONE.card.art);
    STICK.levels.forEach(({ card }, level) => {
      this.preview.setIcon(LoadoutTabs.stickKey(level), card.art);
    });
    for (const companion of INVENTORY_COMPANIONS)
      this.preview.setIcon(`companions-${companion.id}`, companion.icon);
    for (const { id } of MASKS.list)
      this.preview.setIcon(`masks-${id}`, MASKS.art.replace('{id}', id));
    this.preview.onBaked(this.refreshIcons);
  }

  private rows(category: PickCategory, world: InventoryWorld): PickRow[] {
    const { loadout } = world;
    if (category === 'weapons') return this.weaponRows(world);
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
    return [...this.outfitRows(world), ...this.maskRows(world)];
  }

  private maskRows(world: InventoryWorld): PickRow[] {
    const { loadout } = world;
    return MASKS.list.map(({ id }) => ({
      key: `masks-${id}`,
      id,
      isOwned: loadout?.masks.has(id) ?? false,
      isActive: loadout?.mask === id,
      isNew: loadout?.isFresh('masks', id) ?? false,
      make: this.maskMaker(id, world),
    }));
  }

  private outfitRows(world: InventoryWorld): PickRow[] {
    const { loadout } = world;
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

  private weaponRows({ loadout, archery, preview }: InventoryWorld): PickRow[] {
    const inUse = INVENTORY_ARROWS.find(({ id }) => id === archery?.kind);
    return INVENTORY_WEAPONS.map(({ id }) => {
      if (id === 'bow') {
        const { bow } = preview;
        const isOwned = loadout?.gear.has('bow') ?? false;
        return {
          key: 'weapons-bow',
          id,
          isOwned,
          isActive: loadout?.weapon === 'bow',
          isNew: loadout?.hasFresh('arrows') ?? false,
          make: bow ? () => this.models.bow(bow) : null,
          note: isOwned && inUse ? `${inUse.name} in use` : 'Not found yet',
        };
      }
      const level = Math.max(0, loadout?.stickLevel ?? 0);
      const model = preview.weapon(id, level);
      const isOwned = loadout?.hasWeapon(id) ?? false;
      return {
        key: id === 'stick' ? LoadoutTabs.stickKey(level) : `weapons-${id}`,
        id,
        isOwned,
        isActive: loadout?.weapon === id,
        isNew: loadout?.isFresh('weapons', id) ?? false,
        make: model ? () => this.models.weapon(model) : null,
        note:
          id === 'stick'
            ? `${String(loadout?.sticks.size ?? 0)} of ${String(STICK.ground.spots.length)} sticks found`
            : isOwned
              ? id === 'sword'
                ? 'Has a spin attack'
                : 'Slow, strong knockback'
              : 'Not found yet',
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
    const { inyo, faces, baseMaps } = world.preview;
    if (!inyo || !faces || !world.preview.hasOutfitTexture(id)) return null;
    return () =>
      this.models.player(
        inyo,
        faces,
        baseMaps,
        world.preview.outfitAsset(id),
        world.preview.outfitTexture(id),
      );
  }

  private maskMaker(
    id: MaskId,
    world: InventoryWorld,
  ): (() => PreviewItem) | null {
    const { inyo, faces, baseMaps } = world.preview;
    const outfit = this.outfitUnderMask(world);
    const mask = world.preview.mask(id);
    if (!inyo || !faces || !mask || !world.preview.hasOutfitTexture(outfit))
      return null;
    return () =>
      this.models.masked(
        inyo,
        faces,
        baseMaps,
        world.preview.outfitAsset(outfit),
        world.preview.outfitTexture(outfit),
        mask,
      );
  }

  private bakeEntries(
    category: PickCategory,
    world: InventoryWorld,
  ): BakeEntry[] {
    if (category !== 'outfits') return [];
    const entries: BakeEntry[] = [];
    for (const row of this.outfitRows(world))
      if (row.make) entries.push({ key: row.key, make: row.make });
    return entries;
  }

  private async showWhenLoaded(
    key: string,
    outfit: OutfitId,
    world: InventoryWorld,
    maker: () => (() => PreviewItem) | null,
  ): Promise<void> {
    this.wanted = key;
    await world.preview.loadOutfit(outfit);
    if (this.wanted !== key) return;
    const make = maker();
    if (make) this.preview.show(key, make);
    this.parts.view.classList.remove('loading');
  }

  private releaseOutfits(world: InventoryWorld, keep: OutfitId | null): void {
    for (const outfit of INVENTORY_OUTFITS) {
      const key = `outfits-${outfit.id}`;
      if (outfit.id === keep || this.preview.isShowing(key)) continue;
      this.preview.drop(key);
      world.preview.releaseOutfit(outfit.id);
    }
  }

  private tiles(
    rows: readonly PickRow[],
    selected: number,
    category: PickCategory,
  ): void {
    const { parts } = this;
    const isWeapons = category === 'weapons';
    const keys = rows
      .map(
        (row) =>
          `${row.key}:${row.note ?? ''}${String(row.isActive)}${String(row.isNew)}${String(row.isOwned)}`,
      )
      .join(',');
    if (keys === this.tileKeys && parts.list.firstElementChild) {
      this.select(selected);
      return;
    }
    this.tileKeys = keys;
    const masksFrom = INVENTORY_OUTFITS.length;
    parts.list.className = 'inventory-list';
    const grid = parts.clone('grid');
    grid.classList.toggle('weapon-list', isWeapons);
    grid.classList.toggle('outfit-list', category === 'outfits');
    rows.forEach((row, index) => {
      const range = INVENTORY_WEAPONS[index]?.range;
      if (isWeapons && range !== INVENTORY_WEAPONS[index - 1]?.range)
        grid.append(this.rangeTitle(range === 'long'));
      if (category === 'outfits' && index === 0)
        grid.append(this.wearTitle('Outfits', rows.slice(0, masksFrom)));
      if (category === 'outfits' && index === masksFrom)
        grid.append(this.wearTitle('Masks', rows.slice(masksFrom)));
      grid.append(this.pick(row, index, isWeapons));
    });
    parts.list.replaceChildren(grid);
    this.select(selected);
    this.refreshIcons();
  }

  private pick(row: PickRow, index: number, isWeapon: boolean): HTMLElement {
    const { parts } = this;
    const tile = parts.clone(isWeapon ? 'weapon-row' : 'tile');
    tile.dataset.index = String(index);
    tile.dataset.key = row.key;
    tile.classList.toggle('locked', !row.isOwned);
    if (isWeapon) {
      parts.text(tile, 'b', LoadoutTabs.weaponName(row));
      parts.text(tile, 'small', row.note ?? '');
    }
    if (row.isActive) {
      const mark = parts.clone('equipped');
      const isWorn =
        row.key.startsWith('outfits-') || row.key.startsWith('masks-');
      mark.textContent = isWorn
        ? 'Wearing'
        : row.key.startsWith('companions-')
          ? 'With you'
          : 'Equipped';
      tile.append(mark);
    }
    if (row.isNew) tile.append(parts.clone('new'));
    if (!row.isOwned) tile.append(parts.svg('lock'));
    return tile;
  }

  private rangeTitle(isLong: boolean): HTMLElement {
    const title = this.parts.clone('weapon-range');
    this.parts.text(title, 'span', isLong ? 'Long range' : 'Close range');
    title.append(this.parts.gem(keyLabel(KEY_BINDINGS.weapon[0])));
    return title;
  }

  private wearTitle(name: string, rows: readonly PickRow[]): HTMLElement {
    const title = this.parts.clone('wear-title');
    const found = rows.filter(({ isOwned }) => isOwned).length;
    this.parts.text(title, 'b', name);
    this.parts.text(
      title,
      'small',
      `${String(found)} / ${String(rows.length)}`,
    );
    return title;
  }

  private select(selected: number): void {
    const isMask =
      this.parts.list
        .querySelector<HTMLElement>(`[data-index="${String(selected)}"]`)
        ?.dataset.key?.startsWith('masks-') ?? false;
    for (const tile of this.parts.list.querySelectorAll<HTMLElement>(
      '[data-index]',
    )) {
      tile.classList.toggle(
        'selected',
        Number(tile.dataset.index) === selected,
      );
      tile.classList.toggle(
        'viewed',
        isMask && tile.dataset.key === `outfits-${String(this.tried)}`,
      );
    }
  }

  private readonly refreshIcons = (): void => {
    for (const tile of this.parts.list.querySelectorAll<HTMLElement>(
      '[data-key]',
    )) {
      const image = tile.querySelector('img');
      const source = this.preview.icon(tile.dataset.key ?? '');
      if (!source) tile.classList.add('loading');
      else if (image && image.getAttribute('src') !== source)
        this.parts.load(tile, image, source);
    }
  };

  private card(view: CardView): void {
    const { parts, preview } = this;
    const { row } = view;
    const card = parts.fragment('detail');
    parts.text(card, 'h3', view.name);
    parts.text(card, '.inventory-kind', view.kind);
    const text = parts.find(card, '.inventory-text');
    text.replaceWith(...view.body);
    parts.find(card, '.inventory-earn').replaceChildren(...view.earn);
    parts.find(card, '.inventory-actions').replaceChildren(...view.actions);
    preview.mount(parts.view);
    parts.detail.replaceChildren(card);
    parts.view.classList.toggle('loading', !row.make);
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
    return [bold, ...rest];
  }

  private useWeapon(world: InventoryWorld, selected: number): void {
    const { loadout, archery } = world;
    const { variant } = this;
    const id = INVENTORY_WEAPONS[selected]?.id;
    if (!id || !loadout) return;
    if (id === 'bow') {
      const arrow = variant === null ? null : INVENTORY_ARROWS[variant];
      if (!arrow) loadout.equip('bow');
      else if (loadout.arrows.has(arrow.id)) archery?.setKind(arrow.id);
    } else if (id !== 'stick' || (variant ?? 0) <= loadout.stickLevel)
      loadout.equip(id);
  }

  private renderWeapon(row: PickRow, world: InventoryWorld): void {
    const { parts } = this;
    if (row.id === 'stick') {
      this.renderStick(row, world);
      return;
    }
    if (row.id === 'bow') {
      this.renderBow(row, world);
      return;
    }
    if (row.id === 'bone') {
      this.renderBone(row);
      return;
    }
    parts.strip.replaceChildren();
    this.card({
      row,
      name: CHESTS.cards.sword.name,
      kind: 'Close range weapon',
      body: [
        this.lines(
          row,
          this.cutLine(SWORD.wield),
          this.line('weapon-push', 'Knockback', INVENTORY_MENU.swordPush),
          this.line(
            'weapon-spin',
            'Spin attack',
            'Hold ',
            parts.gem(keyLabel(KEY_BINDINGS.weapon[0])),
            ' and let go to hit everything around you. ',
            INVENTORY_MENU.spinPrey,
          ),
        ),
      ],
      earn: row.isOwned ? [] : this.weaponEarn(row),
      actions: [this.equipButton(row)],
    });
  }

  private renderBone(row: PickRow): void {
    this.parts.strip.replaceChildren();
    this.card({
      row,
      name: BONE.card.name,
      kind: 'Close range weapon',
      body: [
        this.lines(
          row,
          this.cutLine(BONE.wield),
          this.line('weapon-push', 'Knockback', INVENTORY_MENU.bonePush),
          this.line('weapon-spin', 'Spin attack', INVENTORY_MENU.stickNoSpin),
        ),
      ],
      earn: row.isOwned ? [] : this.weaponEarn(row),
      actions: [this.equipButton(row)],
    });
  }

  private renderStick(row: PickRow, world: InventoryWorld): void {
    const { parts } = this;
    const { loadout, preview } = world;
    const found = loadout?.sticks.size ?? 0;
    const owned = loadout?.stickLevel ?? -1;
    const now = LoadoutTabs.need(STICK.levels[Math.max(0, owned)]);
    const shown = this.variant ?? Math.max(0, owned);
    const level = LoadoutTabs.need(STICK.levels[shown]);
    const isAhead = shown > owned;
    const model = preview.weapon('stick', shown);
    const next = STICK.levels[owned + 1];
    parts.strip.replaceChildren(
      ...STICK.levels.map(({ card, need }, index) =>
        this.variantChip({
          index,
          art: card.art,
          name: card.name,
          note: need === 1 ? '1 stick' : `${String(need)} sticks`,
          mark: index === owned ? 'Now' : null,
          isShown: index === shown,
          isLocked: index > owned,
        }),
      ),
    );
    this.card({
      row: {
        ...row,
        key: LoadoutTabs.stickKey(shown),
        make: model ? () => this.models.weapon(model) : null,
      },
      name: level.card.name,
      kind: 'Close range weapon',
      body: [
        this.lines(
          row,
          this.cutLine(level.wield, isAhead && owned >= 0 ? now.wield : null),
          this.line(
            'weapon-push',
            'Knockback',
            ...this.change(now.push, level.push, isAhead && owned >= 0),
          ),
          this.line('weapon-spin', 'Spin attack', INVENTORY_MENU.stickNoSpin),
          this.line(
            'steps',
            `${String(found)} of ${String(STICK.ground.spots.length)} sticks found`,
            this.stickRegions(world),
          ),
        ),
      ],
      earn: !row.isOwned
        ? this.weaponEarn(row)
        : isAhead
          ? this.earnLine(
              'How to improve',
              LoadoutTabs.stickNeed(
                level,
                found,
                `to get the ${level.card.name}`,
              ),
            )
          : next
            ? this.earnLine(
                `Next: ${next.card.name}`,
                LoadoutTabs.stickNeed(next, found, 'in the woods'),
              )
            : this.earnLine('Fully improved', 'You found every stick.'),
      actions: [
        row.isOwned && isAhead
          ? parts.button(
              `Needs ${String(level.need)} sticks`,
              'wear',
              null,
              true,
            )
          : this.equipButton(row),
      ],
    });
  }

  private renderBow(row: PickRow, world: InventoryWorld): void {
    const { parts, variant } = this;
    const { loadout, archery } = world;
    const { arrowKit } = world.preview;
    const arrow = variant === null ? null : INVENTORY_ARROWS[variant];
    const isUnlocked = arrow ? (loadout?.arrows.has(arrow.id) ?? false) : false;
    parts.strip.replaceChildren(
      ...INVENTORY_ARROWS.map(({ id, name }, index) => {
        const isOwned = loadout?.arrows.has(id) ?? false;
        return this.variantChip({
          index,
          art: INVENTORY_MENU.arrowArt.replace('{kind}', id),
          name,
          note: isOwned ? 'Unlocked' : 'Locked',
          mark: archery?.kind === id ? 'In use' : null,
          isShown: index === variant,
          isLocked: !isOwned,
        });
      }),
    );
    this.card({
      row: arrow
        ? {
            ...row,
            key: `arrows-${arrow.id}`,
            make: arrowKit ? () => this.models.arrow(arrowKit, arrow.id) : null,
          }
        : row,
      name: arrow?.name ?? CHESTS.cards.bow.name,
      kind: arrow ? 'Arrow for the bow' : 'Long range weapon',
      body: [
        this.lines(
          row,
          ...(arrow ? [this.line('bow', 'Effect', arrow.blurb)] : []),
          this.arrowLine(arrow?.id ?? 'basic'),
          ...this.groupLine(arrow ?? INVENTORY_ARROWS[0]),
          this.line(
            'swap',
            'Change arrows',
            'Press ',
            parts.gem(keyLabel(KEY_BINDINGS.switchArrow[0])),
            ' with the bow out.',
          ),
        ),
      ],
      earn:
        arrow && !isUnlocked
          ? this.earnLine('How to unlock', arrow.earn)
          : row.isOwned
            ? []
            : this.weaponEarn(row),
      actions: [
        arrow
          ? this.arrowButton(arrow, isUnlocked, archery?.kind === arrow.id)
          : this.equipButton(row),
      ],
    });
  }

  private arrowButton(
    arrow: ArrowInfo,
    isUnlocked: boolean,
    isInUse: boolean,
  ): HTMLElement {
    const { parts } = this;
    if (!isUnlocked) return parts.button('Locked', 'wear', null, true);
    return isInUse
      ? parts.button('✓ In use', 'wear', null, true)
      : parts.button(`Use ${arrow.name}`, 'wear', 'Enter');
  }

  private equipButton(row: PickRow): HTMLElement {
    const { parts } = this;
    if (!row.isOwned) return parts.button('Locked', 'wear', null, true);
    return parts.button(
      row.isActive ? '✓ Equipped' : 'Equip',
      'wear',
      row.isActive ? null : 'Enter',
      row.isActive,
    );
  }

  private weaponEarn(row: PickRow): (Node | string)[] {
    const { earn } = LoadoutTabs.need(
      INVENTORY_WEAPONS.find((entry) => entry.id === row.id),
    );
    return this.earnLine(...earn);
  }

  private variantChip(view: {
    readonly index: number;
    readonly art: string;
    readonly name: string;
    readonly note: string;
    readonly mark: string | null;
    readonly isShown: boolean;
    readonly isLocked: boolean;
  }): HTMLElement {
    const { parts } = this;
    const chip = parts.clone('variant');
    chip.dataset.variant = String(view.index);
    chip.classList.toggle('selected', view.isShown);
    chip.classList.toggle('locked', view.isLocked);
    const image = chip.querySelector('img');
    if (image) parts.load(chip, image, view.art);
    parts.text(chip, 'b', view.name);
    parts.text(chip, 'small', view.note);
    if (view.mark) {
      const mark = parts.clone('variant-mark');
      mark.textContent = view.mark;
      chip.append(mark);
    }
    if (view.isLocked) chip.append(parts.svg('lock'));
    return chip;
  }

  private lines(row: PickRow, ...lines: readonly HTMLElement[]): HTMLElement {
    const list = this.parts.clone('abilities');
    list.classList.toggle('locked', !row.isOwned);
    list.append(...lines);
    return list;
  }

  private line(
    icon: string,
    name: string,
    ...content: readonly (Node | string)[]
  ): HTMLElement {
    const line = this.parts.clone('ability');
    this.parts.setUse(line, icon);
    this.parts.text(line, 'b', name);
    this.parts.find(line, '.ability-key').remove();
    this.parts.find(line, '.ability-line').append(...content);
    return line;
  }

  private cutLine(
    wield: SwordWield,
    before: SwordWield | null = null,
  ): HTMLElement {
    const wolf = this.change(
      String(LoadoutTabs.wolfCuts(before ?? wield)),
      String(LoadoutTabs.wolfCuts(wield)),
      before !== null,
    );
    return this.hitLine([
      ['Wolf', wolf],
      ['Deer', [LoadoutTabs.cuts(DEER.hitsToKill, wield)]],
      ['Bat', [LoadoutTabs.cuts(BATS.hitsToKill, wield)]],
      ['Bee', [LoadoutTabs.cuts(BEES.hitsToKill, wield)]],
      ...LoadoutTabs.oneHit(['Heron', 'Duck']),
    ]);
  }

  private arrowLine(kind: ArrowKind): HTMLElement {
    const deer = kind === 'poison' ? 1 : DEER.hitsToKill;
    const line = this.hitLine([
      ['Wolf', [String(WOLVES.wild.hp)]],
      ['Deer', [String(deer)]],
      ['Heron', [String(kind === 'basic' ? HERONS.hitsToKill : 1)]],
      ...LoadoutTabs.oneHit(INVENTORY_MENU.oneArrowPrey),
    ]);
    this.parts.find(line, '.ability-line').append(INVENTORY_MENU.headshot);
    return line;
  }

  private groupLine(arrow: ArrowInfo | undefined): HTMLElement[] {
    if (!arrow) return [];
    const bees = BEES.arrowKills[arrow.id];
    return [
      this.hitLine(
        [
          ['Bats', [arrow.bats]],
          ['Bees', [bees < BEES.perHive ? String(bees) : 'All']],
        ],
        'Defeated by one arrow',
      ),
    ];
  }

  private hitLine(
    prey: readonly PreyHits[],
    title = 'Hits to defeat',
  ): HTMLElement {
    const list = this.parts.clone('weapon-hits');
    for (const [name, count] of prey) {
      const item = this.parts.clone('weapon-prey');
      this.parts.text(item, 'b', name);
      this.parts.find(item, 'em').append(...count);
      list.append(item);
    }
    return this.line('weapon-hit', title, list);
  }

  private change(
    before: string,
    after: string,
    isBetter: boolean,
  ): (Node | string)[] {
    if (!isBetter || before === after) return [after];
    const better = this.parts.clone('better');
    better.textContent = after;
    return [`${before} → `, better];
  }

  private stickRegions({ loadout }: InventoryWorld): HTMLElement {
    const list = this.parts.clone('weapon-regions');
    REGIONS.titles.forEach((title, region) => {
      const spots = STICK.ground.spots.filter((spot) => spot.region === region);
      const found = spots.filter(({ id }) => loadout?.sticks.has(id)).length;
      const item = this.parts.clone('weapon-region');
      item.style.setProperty(
        '--region',
        INVENTORY_MENU.shrineColors[region] ?? '',
      );
      this.parts.text(item, 'b', title);
      this.parts.text(item, 'em', `${String(found)} / ${String(spots.length)}`);
      list.append(item);
    });
    return list;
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
    const activeName =
      INVENTORY_COMPANIONS.find((entry) => entry.id === world.loadout?.today)
        ?.name ?? 'Your companion';
    let earn: (Node | string)[];
    let actions: HTMLElement[];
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
      actions = [parts.button('Locked', 'wear', null, true)];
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
      kind: companion.kind,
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
    let actions = [this.parts.button('Locked', 'wear', null, true)];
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
      kind: `${outfit.tag} outfit`,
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

  private renderMask(row: PickRow, world: InventoryWorld): void {
    const mask = LoadoutTabs.need(MASKS.list.find(({ id }) => id === row.id));
    const { parts } = this;
    const outfit = this.outfitUnderMask(world);
    const viewKey = `worn-${row.id}-${outfit}`;
    this.card({
      row: { ...row, key: viewKey },
      name: mask.name,
      kind: `Mask, shown on ${OUTFITS[outfit].name}`,
      body: [this.paragraph(mask.text)],
      earn: row.isOwned ? [] : this.earnLine('How to find', mask.earn),
      actions: [
        row.isOwned
          ? parts.button(row.isActive ? 'Take off' : 'Wear', 'wear', 'Enter')
          : parts.button('Locked', 'wear', null, true),
      ],
    });
    this.dropMaskViews(viewKey);
    this.maskViews.add(viewKey);
    if (!row.make)
      void this.showWhenLoaded(viewKey, outfit, world, () =>
        this.maskMaker(mask.id, world),
      );
    this.releaseOutfits(world, outfit);
  }

  private outfitUnderMask({ loadout }: InventoryWorld): OutfitId {
    return this.tried ?? loadout?.outfit ?? 'sunny';
  }

  private dropMaskViews(keep: string | null): void {
    for (const old of this.maskViews) {
      if (old === keep || this.preview.isShowing(old)) continue;
      this.preview.drop(old);
      this.maskViews.delete(old);
    }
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

  private static weaponName(row: PickRow): string {
    if (row.id === 'bow') return CHESTS.cards.bow.name;
    if (row.id === 'sword') return CHESTS.cards.sword.name;
    if (row.id === 'bone') return BONE.card.name;
    return (
      STICK.levels.find(
        (stick) =>
          LoadoutTabs.stickKey(STICK.levels.indexOf(stick)) === row.key,
      )?.card.name ?? ''
    );
  }

  private static oneHit(names: readonly string[]): PreyHits[] {
    return names.map((name) => [name, ['1']]);
  }

  private static cuts(hitsToKill: number, { power }: SwordWield): string {
    const perCut = Math.ceil(SWORD.cuts[0].hit.hits * power);
    return String(Math.ceil(hitsToKill / perCut));
  }

  private static wolfCuts({ power }: SwordWield): number {
    return Math.ceil(WOLVES.wild.hp / (SWORD.cuts[0].hit.hits * power));
  }

  private static stickNeed(
    level: StickLevel,
    found: number,
    where: string,
  ): string {
    const left = level.need - found;
    return `Find ${String(left)} more ${left === 1 ? 'stick' : 'sticks'} ${where}.`;
  }

  private static stickKey(level: number): string {
    return `weapons-stick-${String(Math.max(0, level))}`;
  }

  private static need<Value>(value: Value | undefined | null): Value {
    if (value === undefined || value === null)
      throw new Error('InventoryMenu entry is missing');
    return value;
  }
}
