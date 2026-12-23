import { COMPLETION } from '../../../Config/journey';
import type { InventoryWorld } from '../../../Types/inventory';
import type { CompletionCounts, CompletionId } from '../../../Types/journey';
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
    const percent = JourneyCompletion.percent(world.completion);
    card.dataset.index = String(index);
    card.classList.toggle('selected', isSelected);
    card.style.setProperty('--progress', `${String(percent)}%`);
    parts.text(card, '.inventory-card-count', `${String(percent)}%`);
    if (percent >= 100) parts.markDone(card);
    return card;
  }

  public detail(world: InventoryWorld): void {
    const { parts } = this;
    const percent = `${String(JourneyCompletion.percent(world.completion))}%`;
    const value = document.createElement('b');
    value.textContent = percent;
    parts.total.replaceChildren('Completion', value);
    parts.setHead('Game completion', [`${percent} complete`]);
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
    parts.detail.replaceChildren(list);
  }

  private static percent(counts: CompletionCounts): number {
    return Math.floor(
      COMPLETION.reduce(
        (sum, { id, weight }) =>
          sum + weight * JourneyCompletion.share(counts, id),
        0,
      ),
    );
  }

  private static share(counts: CompletionCounts, id: CompletionId): number {
    const { done, total } = counts[id];
    return total > 0 ? Math.min(1, done / total) : 0;
  }
}
