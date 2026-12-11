import { TAB_TITLE } from '../../../Config/tabTitle';
import type { TabScene, TabState } from '../../../Types/tabTitle';

export default class TabTitle {
  private lastStep: number; // ms
  private step: number; // strip frames shown
  private shown: string;

  public constructor() {
    this.lastStep = -Infinity;
    this.step = 0;
    this.shown = document.title;
  }

  public update(timestamp: number, state: () => TabState): void {
    if (timestamp - this.lastStep < TAB_TITLE.frameTime) return;
    this.lastStep = timestamp;
    this.step += 1;
    this.show(this.text(state()));
  }

  public destroy(): void {
    this.show(TAB_TITLE.game);
  }

  private show(text: string): void {
    if (text === this.shown) return;
    this.shown = text;
    document.title = text;
  }

  private text(state: TabState): string {
    switch (state.stage) {
      case 'menu':
        return TAB_TITLE.game;
      case 'away':
        return TAB_TITLE.away;
      case 'credits':
        return TAB_TITLE.credits;
      case 'shrine':
        return `${TAB_TITLE.short} ${TAB_TITLE.shrine} ${state.place}`;
      case 'play':
        return `${TAB_TITLE.short} ${this.strip(TabTitle.scene(state))}`;
    }
  }

  private strip(scene: TabScene): string {
    const { cells, propCells, gap } = TAB_TITLE;
    const moverCell = cells - 1 - (this.step % cells);
    const row: string[] = [];
    for (let cell = 0; cell < cells; cell++) {
      const prop = propCells.indexOf(cell);
      if (cell === moverCell) row.push(scene.mover);
      else row.push(prop >= 0 ? (scene.props[prop] ?? gap) : gap);
    }
    return row.join('');
  }

  private static scene(state: TabState): TabScene {
    if (state.activity !== 'walking')
      return TAB_TITLE.activities[state.activity];
    return state.isNight ? TAB_TITLE.night : TAB_TITLE.seasons[state.season];
  }
}
