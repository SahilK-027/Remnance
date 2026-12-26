import { INVENTORY_MENU } from '../../../Config/inventoryMenu';
import { SIDE_QUESTS } from '../../../Config/journey';
import { REGIONS } from '../../../Config/regions';
import { SHRINE_KEYS } from '../../../Config/shrineKeys';
import type { InventoryWorld } from '../../../Types/inventory';
import type { SideQuest } from '../../../Types/journey';
import type { ShrineKey } from '../../../Types/shrineKeys';
import JourneyCompletion from './JourneyCompletion';
import JourneyQuests from './JourneyQuests';
import type MenuParts from './MenuParts';

interface ShrineRow {
  readonly region: number;
  readonly color: string;
  readonly name: string;
  readonly isOpen: boolean;
  readonly isComplete: boolean;
  readonly isCurrent: boolean;
  readonly found: number;
  readonly sub: string;
}

export default class JourneyTab {
  private readonly parts: MenuParts;
  private readonly quests: JourneyQuests;
  private readonly completion: JourneyCompletion;

  public constructor(parts: MenuParts) {
    this.parts = parts;
    this.quests = new JourneyQuests(parts);
    this.completion = new JourneyCompletion(parts);
  }

  public count(world: InventoryWorld): number {
    return this.questsFrom(world) + SIDE_QUESTS.length + 1;
  }

  public render(world: InventoryWorld, selected: number): void {
    const { parts } = this;
    const rows = this.rows(world);
    const { perRegion } = SHRINE_KEYS;
    const completionIndex = rows.length + SIDE_QUESTS.length;
    const found = rows.reduce((sum, row) => sum + row.found, 0);
    parts.setTotal('Keys', found, perRegion * REGIONS.names.length);
    parts.list.className = 'inventory-list inventory-cards';
    parts.list.replaceChildren(
      ...rows.map((row, index) => this.card(row, index, selected)),
      ...this.quests.cards(world, rows.length, selected),
      this.completion.card(
        world,
        completionIndex,
        selected === completionIndex,
      ),
    );
    const quest = this.questAt(world, selected);
    if (quest) {
      this.quests.detail(quest, world);
      return;
    }
    const row = rows[selected];
    if (!row) {
      this.completion.detail(world);
      return;
    }
    if (!row.isOpen) {
      parts.setHead(
        row.name,
        [`${REGIONS.names[row.region] ?? ''} region`],
        'Locked',
        'lock',
        true,
      );
      const asleep = parts.clone('journey-asleep');
      parts.find(asleep, 'p').textContent = `${row.sub}.`;
      parts.detail.replaceChildren(asleep);
      return;
    }
    parts.setHead(
      row.name,
      [
        `${REGIONS.names[row.region] ?? ''} region`,
        `${String(row.found)} of ${String(perRegion)} keys`,
      ],
      row.isComplete ? 'Complete' : '',
      row.isComplete ? 'tick' : null,
    );
    parts.detail.replaceChildren(
      this.steps(row, world),
      this.keyList(row, world),
      this.foot(row),
    );
  }

  public questSpot(
    world: InventoryWorld,
    selected: number,
  ): { readonly x: number; readonly z: number } | null {
    const quest = this.questAt(world, selected);
    return quest ? this.quests.spot(quest, world) : null;
  }

  public track(target: Element, world: InventoryWorld): boolean {
    const row = target.closest<HTMLElement>('[data-track]');
    if (!row) return false;
    world.track(Number(row.dataset.track));
    return true;
  }

  private questsFrom(world: InventoryWorld): number {
    return world.regionUnlock?.sequence.length ?? 0;
  }

  private questAt(world: InventoryWorld, selected: number): SideQuest | null {
    return SIDE_QUESTS[selected - this.questsFrom(world)] ?? null;
  }

  private rows(world: InventoryWorld): ShrineRow[] {
    const unlock = world.regionUnlock;
    if (!unlock) return [];
    const frontier = unlock.frontier;
    return unlock.sequence.map((region, index) => {
      const isOpen = unlock.isUnlocked(region);
      const isComplete = isOpen && (unlock.isComplete || region !== frontier);
      return {
        region,
        color:
          INVENTORY_MENU.shrineColors[region] ?? INVENTORY_MENU.shrineColors[0],
        name:
          world.shrineNames[region] ?? `${REGIONS.names[region] ?? ''} Shrine`,
        isOpen,
        isComplete,
        isCurrent: isOpen && !isComplete,
        found: isOpen ? (world.keys?.count(region) ?? 0) : 0,
        sub:
          index === 1
            ? `Opens after the ${world.shrineNames[unlock.sequence[0] ?? 0] ?? 'first shrine'}`
            : 'Complete the other shrines first',
      };
    });
  }

  private card(row: ShrineRow, index: number, selected: number): HTMLElement {
    const { parts } = this;
    const card = parts.clone('card');
    card.dataset.index = String(index);
    card.classList.toggle('selected', index === selected);
    card.classList.toggle('asleep', !row.isOpen);
    card.classList.toggle('calling', row.isCurrent);
    const ring = parts.find(card, '.inventory-ring');
    if (ring instanceof HTMLImageElement) {
      ring.src = row.isOpen
        ? SHRINE_KEYS.ringArt
            .replace('{region}', String(row.region))
            .replace('{found}', String(row.found))
        : '/assets/icons/key_ring_locked.svg';
    }
    parts.text(card, 'b', row.name);
    parts.text(
      card,
      'small',
      row.isComplete ? 'Complete' : row.isCurrent ? 'In progress' : 'Locked',
    );
    if (row.isComplete) parts.markDone(card);
    const count = parts.find(card, '.inventory-card-count');
    if (row.isOpen) {
      const value = document.createElement('b');
      value.textContent = String(row.found);
      count.replaceChildren(value, ` / ${String(SHRINE_KEYS.perRegion)}`);
    }
    return card;
  }

  private steps(row: ShrineRow, world: InventoryWorld): HTMLElement {
    const { parts } = this;
    const keysDone = row.found >= SHRINE_KEYS.perRegion;
    const solved = row.isComplete || (keysDone && world.isSolved(row.region));
    const done = [keysDone, solved, row.isComplete, row.isComplete];
    const now = done.indexOf(false);
    const strip = parts.clone('steps');
    const { steps, lastStep } = INVENTORY_MENU;
    const isLast = world.regionUnlock?.sequence.at(-1) === row.region;
    const labels = isLast ? [...steps.slice(0, -1), lastStep] : steps;
    labels.forEach((label, index) => {
      const step = parts.clone('step');
      step.classList.toggle('done', done[index] === true);
      step.classList.toggle('now', index === now);
      parts.text(step, 'span', label);
      strip.append(step);
    });
    return strip;
  }

  private keyList(row: ShrineRow, world: InventoryWorld): HTMLElement {
    const { parts } = this;
    const list = parts.clone('keys');
    const keys =
      world.keys?.keys.filter((key) => key.region === row.region) ?? [];
    const found = new Set(world.keys?.saveState.found ?? []);
    for (const key of keys)
      list.append(
        found.has(key.id)
          ? this.foundKey(key, row)
          : this.missingKey(key, world),
      );
    return list;
  }

  private foundKey(key: ShrineKey, row: ShrineRow): HTMLElement {
    const { parts } = this;
    const element = parts.clone('key-found');
    element.style.setProperty('--region', row.color);
    parts.setUse(parts.find(element, '.key-icon'), 'memory-shrine');
    parts.text(element, 'b', key.name);
    parts.text(element, 'small', `Found · ${key.hint}`);
    parts.setUse(parts.find(element, '.key-state'), 'tick');
    return element;
  }

  private missingKey(key: ShrineKey, world: InventoryWorld): HTMLElement {
    const { parts } = this;
    const element = parts.clone('key-missing');
    const isTracked = world.trackedKey === key.id;
    element.dataset.track = String(key.id);
    element.classList.toggle('tracked', isTracked);
    parts.text(element, 'b', key.name);
    parts.text(element, 'small', key.hint);
    const distance = world.player
      ? `${String(Math.round(Math.hypot(key.x - world.player.x, key.z - world.player.z)))} m`
      : '';
    parts.text(
      element,
      '.key-state',
      isTracked ? `Following${distance ? ` · ${distance}` : ''}` : distance,
    );
    return element;
  }

  private foot(row: ShrineRow): HTMLElement {
    const { parts } = this;
    const foot = parts.clone('keys-foot');
    const left = SHRINE_KEYS.perRegion - row.found;
    parts.text(
      foot,
      '.keys-note',
      row.isComplete
        ? 'Shrine complete.'
        : left > 0
          ? 'Click a missing key to follow it.'
          : 'All keys found. Go to the shrine.',
    );
    return foot;
  }
}
