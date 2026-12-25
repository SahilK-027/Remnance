import { COMPLETION } from '../../../Config/journey';
import type { InventoryWorld } from '../../../Types/inventory';
import type { CompletionCounts, CompletionId } from '../../../Types/journey';
import { gameProgress, xpText } from '../../Utils/gameProgress';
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
    const { percent } = gameProgress(world.completion);
    card.dataset.index = String(index);
    card.classList.toggle('selected', isSelected);
    card.style.setProperty('--progress', `${String(percent)}%`);
    parts.text(card, '.inventory-card-count', `${String(percent)}%`);
    if (percent >= 100) parts.markDone(card);
    return card;
  }

  public detail(world: InventoryWorld): void {
    const { parts } = this;
    const { percent, xp, maxXp, level, nextXp } = gameProgress(
      world.completion,
    );
    const value = document.createElement('b');
    value.textContent = `${String(percent)}%`;
    parts.total.replaceChildren('Completion', value);
    parts.setHead('Game completion', [`${String(percent)}% complete`]);
    const card = parts.clone('level-card');
    card.style.setProperty(
      '--progress',
      `${((xp / Math.max(1, maxXp)) * 100).toFixed(1)}%`,
    );
    parts.text(card, 'b', `Level ${String(level)}`);
    parts.text(card, 'em', `${xpText(xp)} / ${xpText(maxXp)} XP`);
    parts.text(
      card,
      'small',
      nextXp === null
        ? 'Highest level reached.'
        : `${xpText(nextXp - xp)} XP to level ${String(level + 1)}`,
    );
    const list = parts.clone('completion-list');
    for (const { id, label } of COMPLETION) {
      const { done, total } = world.completion[id];
      const share = JourneyCompletion.share(world.completion, id);
      const row = parts.clone('completion-row');
      row.classList.toggle('done', share >= 1);
      row.style.setProperty('--progress', `${(share * 100).toFixed(1)}%`);
      parts.text(row, 'b', label);
      parts.text(
        row,
        'em',
        id === 'explored'
          ? `${String(done)}%`
          : `${String(done)} / ${String(total)}`,
      );
      list.append(row);
    }
    parts.detail.replaceChildren(card, list);
  }

  private static share(counts: CompletionCounts, id: CompletionId): number {
    const { done, total } = counts[id];
    return total > 0 ? Math.min(1, done / total) : 0;
  }
}
