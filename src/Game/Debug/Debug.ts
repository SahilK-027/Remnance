import './debug.scss';
import { Pane } from 'tweakpane';
import type { DebugTargets } from '../../Types/debug';
import type Player from '../Entities/Player/Player';
import type Archery from '../Systems/Archery/Archery';
import type Boat from '../Systems/Boat/Boat';
import { addCorePanels } from './Panels/Core/corePanels';
import { addEntitiesPanels } from './Panels/Entities/entitiesPanels';
import { addPostFxPanel } from './Panels/PostFx/postFxPanel';
import { addSystemsPanels } from './Panels/Systems/systemsPanels';
import { addStatsPanel } from './Panels/statsPanel';
import { addWorldPanels } from './Panels/World/worldPanels';

export default class Debug {
  private readonly pane: Pane;

  public constructor(targets: DebugTargets) {
    this.pane = new Pane({ title: 'Debug' });

    addStatsPanel(this.pane, targets.time, targets.renderer, targets.gpuTimer);
    addCorePanels(this.pane, targets);
    addWorldPanels(this.pane, targets.world);
    addPostFxPanel(this.pane, targets.postFx);
  }

  public addPlayer(player: Player, archery: Archery, boat: Boat): void {
    addEntitiesPanels(this.pane, player);
    addSystemsPanels(this.pane, player, archery, boat);
  }

  public destroy(): void {
    this.pane.dispose();
  }
}
