import { COMPLETION } from '../../../Config/journey';
import type { InventoryWorld } from '../../../Types/inventory';
import {
  doneShare,
  doneText,
  gameLevel,
  nextBadgeText,
} from '../../Utils/gameProgress';
import type MenuParts from './MenuParts';

export default class JourneyCompletion {
  private readonly parts: MenuParts;

  public constructor(parts: MenuParts) {
    this.parts = parts;
  }

  public card(
    world: InventoryWorld,
    index: number,
    isSelected: boolean,
  ): HTMLElement {
    const { parts } = this;
    const card = parts.clone('completion-card');
    const level = gameLevel(world.completion);
    card.dataset.index = String(index);
    card.classList.toggle('selected', isSelected);
    card.style.setProperty('--progress', `${String(level)}%`);
    parts.text(card, '.inventory-card-count', `${String(level)}%`);
    if (level >= 100) parts.markDone(card);
    return card;
  }

  public detail(world: InventoryWorld): void {
    const { parts } = this;
    const level = gameLevel(world.completion);
    const value = document.createElement('b');
    value.textContent = `${String(level)}%`;
    parts.total.replaceChildren('Completion', value);
    parts.setHead('Game completion', [`${String(level)}% complete`]);
    const card = parts.clone('level-card');
    card.style.setProperty('--progress', `${String(level)}%`);
    parts.text(card, 'b', `Level ${String(level)}`);
    parts.text(card, 'small', nextBadgeText(level));
    const list = parts.clone('completion-list');
    for (const { id, label } of COMPLETION) {
      const share = doneShare(world.completion, id);
      const row = parts.clone('completion-row');
      row.classList.toggle('done', share >= 1);
      row.style.setProperty('--progress', `${(share * 100).toFixed(1)}%`);
      parts.text(row, 'b', label);
      parts.text(row, 'em', doneText(world.completion, id));
      list.append(row);
    }
    parts.detail.replaceChildren(card, list);
  }
}
