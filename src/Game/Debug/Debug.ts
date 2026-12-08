import './debug.scss';
import { type FolderApi, Pane } from 'tweakpane';
import type { DebugTargets, PlayerDebugTargets } from '../../Types/debug';
import type MainLoader from '../UI/MainLoader/MainLoader';
import { addCorePanels } from './Panels/Core/corePanels';
import { addEntitiesPanels } from './Panels/Entities/entitiesPanels';
import { addPostFxPanel } from './Panels/PostFx/postFxPanel';
import { addSystemsPanels } from './Panels/Systems/systemsPanels';
import { addStatsPanel } from './Panels/statsPanel';
import { addUiPanels } from './Panels/UI/uiPanels';
import { addWorldPanels } from './Panels/World/worldPanels';

export default class Debug {
  private readonly pane: Pane;
  private uiFolder: FolderApi | null; // only while the main loader shows

  public constructor(targets: DebugTargets) {
    this.pane = new Pane({ title: 'Debug' });
    this.uiFolder = null;

    addStatsPanel(this.pane, targets.time, targets.renderer, targets.gpuTimer);
    addCorePanels(this.pane, targets);
    addWorldPanels(this.pane, targets.world);
    addPostFxPanel(this.pane, targets.postFx);
  }

  public addPlayer(targets: PlayerDebugTargets): void {
    addEntitiesPanels(this.pane, targets);
    addSystemsPanels(this.pane, targets);
  }

  public addLoader(loader: MainLoader): void {
    this.uiFolder = addUiPanels(this.pane, loader);
  }

  public removeLoader(): void {
    this.uiFolder?.dispose();
    this.uiFolder = null;
  }

  public destroy(): void {
    this.pane.dispose();
  }
}
