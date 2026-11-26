import { Pane } from 'tweakpane';
import type { DebugTargets } from '../../Types/debug';
import { addCorePanels } from './Panels/Core/corePanels';
import { addStatsPanel } from './Panels/statsPanel';
import { addLightingPanel } from './Panels/World/lightingPanel';
import { addTerrainPanel } from './Panels/World/terrainPanel';

export default class Debug {
  private readonly pane: Pane;

  public constructor(targets: DebugTargets) {
    this.pane = new Pane({ title: 'Debug' });

    addStatsPanel(this.pane, targets.time, targets.renderer);
    addCorePanels(this.pane, targets);
    addLightingPanel(this.pane, targets.world.lighting);
    addTerrainPanel(this.pane, targets.world);
  }

  public destroy(): void {
    this.pane.dispose();
  }
}
