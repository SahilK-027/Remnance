import { Pane } from 'tweakpane';
import type { DebugTargets } from '../../Types/debug';
import { addCorePanels } from './Panels/Core/corePanels';
import { addStatsPanel } from './Panels/statsPanel';

export default class Debug {
  private readonly pane: Pane;

  public constructor({ time, renderer }: DebugTargets) {
    this.pane = new Pane({ title: 'Debug' });

    addStatsPanel(this.pane, time, renderer);
    addCorePanels(this.pane, time);
  }

  public destroy(): void {
    this.pane.dispose();
  }
}
