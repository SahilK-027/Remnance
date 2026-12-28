import './debug.scss';
import { type FolderApi, Pane } from 'tweakpane';
import type { DebugTargets, PlayerDebugTargets } from '../../Types/debug';
import type Time from '../Core/Time';
import type MainLoader from '../UI/MainLoader/MainLoader';
import { addCorePanels } from './Panels/Core/corePanels';
import { addEntitiesPanels } from './Panels/Entities/entitiesPanels';
import { addPostFxPanel } from './Panels/PostFx/postFxPanel';
import { addPerfAuditPanel } from './Panels/perfAuditPanel';
import { addShrineTestPanel } from './Panels/Systems/shrineTestPanel';
import { addSystemsPanels } from './Panels/Systems/systemsPanels';
import { addStatsPanel } from './Panels/statsPanel';
import { addUiPanels } from './Panels/UI/uiPanels';
import { addWorldPanels } from './Panels/World/worldPanels';
import PerfAudit from './PerfAudit';
import ShrineTester from './ShrineTester';

export default class Debug {
  private readonly pane: Pane;
  private readonly perfAudit: PerfAudit;
  private readonly time: Time;
  private shrineTester: ShrineTester | null;
  private uiFolder: FolderApi | null;

  public constructor(targets: DebugTargets) {
    this.pane = new Pane({ title: 'Debug' });
    this.perfAudit = new PerfAudit(targets);
    this.time = targets.time;
    this.shrineTester = null;
    this.uiFolder = null;

    addStatsPanel(this.pane, targets.time, targets.renderer, targets.gpuTimer);
    addPerfAuditPanel(this.pane, this.perfAudit);
    addCorePanels(this.pane, targets);
    addWorldPanels(this.pane, targets.world);
    addPostFxPanel(this.pane, targets.postFx);
  }

  public addPlayer(targets: PlayerDebugTargets): void {
    addEntitiesPanels(this.pane, targets);
    addSystemsPanels(this.pane, targets);
    this.shrineTester = new ShrineTester(targets.player, targets.shrineHall);
    addShrineTestPanel(this.pane, this.shrineTester, targets.playEnding);
  }

  public addLoader(loader: MainLoader): void {
    this.uiFolder = addUiPanels(this.pane, loader);
  }

  public removeLoader(): void {
    this.uiFolder?.dispose();
    this.uiFolder = null;
  }

  public update(): void {
    this.perfAudit.update();
    this.shrineTester?.update(this.time.delta);
  }

  public destroy(): void {
    this.perfAudit.destroy();
    this.pane.dispose();
  }
}
