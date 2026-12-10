import { INVENTORY_MENU } from '../../../Config/inventoryMenu';
import { REGIONS } from '../../../Config/regions';
import { SHRINE_KEYS } from '../../../Config/shrineKeys';
import type { InventoryWorld } from '../../../Types/inventory';
import type { ShrineKey } from '../../../Types/shrineKeys';
import type MenuParts from './MenuParts';

interface ShrineRow {
  readonly region: number;
  readonly color: string;
  readonly name: string;
  readonly isOpen: boolean;
  readonly isAwake: boolean;
  readonly isCalling: boolean;
  readonly found: number;
  readonly sub: string; // why a closed shrine is asleep
}

export default class JourneyTab {
  private readonly parts: MenuParts;

  public constructor(parts: MenuParts) {
    this.parts = parts;
  }

  public count(world: InventoryWorld): number {
    return world.regionUnlock?.sequence.length ?? 0;
  }

  public render(world: InventoryWorld, selected: number): void {
    const { parts } = this;
    const rows = this.rows(world);
    const { perRegion } = SHRINE_KEYS;
    const found = rows.reduce((sum, row) => sum + row.found, 0);
    parts.setTotal('Keys', found, perRegion * REGIONS.names.length);
    parts.list.className = 'inventory-list inventory-cards';
    parts.list.replaceChildren(
      ...rows.map((row, index) => this.card(row, index, selected)),
      ...parts.padCards(rows.length),
    );
    const row = rows[selected];
    if (!row) {
      parts.detail.replaceChildren();
      return;
    }
    if (!row.isOpen) {
      parts.setHead(
        row.name,
        [`${REGIONS.names[row.region] ?? ''} region`],
        'Asleep',
        'lock',
        true,
      );
      const asleep = parts.clone('journey-asleep');
      parts.find(asleep, 'p').textContent =
        `${row.sub}. Wake the shrine before it to reach this land. Its remnants and memories wait here.`;
      parts.detail.replaceChildren(asleep);
      return;
    }
    parts.setHead(
      row.name,
      [
        `${REGIONS.names[row.region] ?? ''} region`,
        `${String(row.found)} of ${String(perRegion)} remnants`,
      ],
      row.isAwake ? 'Awake' : '',
      row.isAwake ? 'tick' : null,
    );
    parts.detail.replaceChildren(
      this.steps(row, world),
      this.keyList(row, world),
      this.foot(row),
    );
  }

  public track(target: Element, world: InventoryWorld): boolean {
    const row = target.closest<HTMLElement>('[data-track]');
    if (!row) return false;
    world.track(Number(row.dataset.track));
    return true;
  }

  private rows(world: InventoryWorld): ShrineRow[] {
    const unlock = world.regionUnlock;
    if (!unlock) return [];
    const frontier = unlock.frontier;
    return unlock.sequence.map((region, index) => {
      const isOpen = unlock.isUnlocked(region);
      const isAwake = isOpen && (unlock.isComplete || region !== frontier);
      return {
        region,
        color:
          INVENTORY_MENU.shrineColors[region] ?? INVENTORY_MENU.shrineColors[0],
        name:
          world.shrineNames[region] ?? `${REGIONS.names[region] ?? ''} Shrine`,
        isOpen,
        isAwake,
        isCalling: isOpen && !isAwake,
        found: isOpen ? (world.keys?.count(region) ?? 0) : 0,
        sub:
          index === 1
            ? `Opens after the ${world.shrineNames[unlock.sequence[0] ?? 0] ?? 'first shrine'}`
            : 'Region not revealed',
      };
    });
  }

  private card(row: ShrineRow, index: number, selected: number): HTMLElement {
    const { parts } = this;
    const card = parts.clone('card');
    card.dataset.index = String(index);
    card.classList.toggle('selected', index === selected);
    card.classList.toggle('asleep', !row.isOpen);
    card.classList.toggle('calling', row.isCalling);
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
      row.isAwake ? 'Awake' : row.isCalling ? 'Calling you' : 'Asleep',
    );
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
    const solved = row.isAwake || (keysDone && world.isSolved(row.region));
    const done = [keysDone, solved, row.isAwake, row.isAwake];
    const now = done.indexOf(false);
    const strip = parts.clone('steps');
    INVENTORY_MENU.steps.forEach((label, index) => {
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
    if (row.isAwake) {
      const memory = parts.clone('key-found');
      memory.style.setProperty('--region', row.color);
      parts.setUse(parts.find(memory, '.key-icon'), 'memory-shrine');
      parts.text(
        memory,
        '.memory-line',
        `The ${REGIONS.names[row.region] ?? ''} woods remember.`,
      );
      parts.text(memory, 'small', `Heard when the ${row.name} woke`);
      parts.find(memory, '.key-state').remove();
      list.append(memory);
    }
    return list;
  }

  private foundKey(key: ShrineKey, row: ShrineRow): HTMLElement {
    const { parts } = this;
    const element = parts.clone('key-found');
    element.style.setProperty('--region', row.color);
    parts.setUse(
      parts.find(element, '.key-icon'),
      JourneyTab.memoryIcon(key.memory),
    );
    parts.text(element, '.memory-line', key.memory);
    parts.text(element, 'small', key.name);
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
    const hint = key.route
      ? INVENTORY_MENU.keyHints[key.route]
      : `Somewhere in the ${REGIONS.names[key.region] ?? 'Blue'} region`;
    parts.text(element, 'small', hint);
    const distance = world.player
      ? `${String(Math.round(Math.hypot(key.x - world.player.x, key.z - world.player.z)))} m`
      : '';
    parts.text(
      element,
      '.key-state',
      isTracked ? `Tracking${distance ? ` · ${distance}` : ''}` : distance,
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
      row.isAwake
        ? 'This land is awake.'
        : left > 0
          ? 'Pick a missing remnant to track it.'
          : 'All remnants found. The door can open.',
    );
    return foot;
  }

  private static memoryIcon(memory: string): string {
    const text = memory.toLowerCase();
    return (
      INVENTORY_MENU.memoryIcons.find((entry) =>
        entry.words.some((word) => text.includes(word)),
      )?.icon ?? 'memory-other'
    );
  }
}
