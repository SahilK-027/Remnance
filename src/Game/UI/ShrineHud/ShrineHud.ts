import * as THREE from 'three';
import type {
  MazeChipEvents,
  TrialHit,
  TrialHudView,
} from '../../../Types/shrineHud';
import type EventEmitter from '../../Core/EventEmitter';
import FailFlash from '../FailFlash/FailFlash';
import HitPops from '../HitPops/HitPops';
import type Hud from '../Hud/Hud';
import MazeChip from '../MazeChip/MazeChip';
import MazeMap from '../MazeMap/MazeMap';
import MazeTimer from '../MazeTimer/MazeTimer';
import PathMap from '../PathMap/PathMap';
import TrialLadder from '../TrialLadder/TrialLadder';
import TrialTimer from '../TrialTimer/TrialTimer';
import WindGauge from '../WindGauge/WindGauge';
import WindHint from '../WindHint/WindHint';
import WindScore from '../WindScore/WindScore';

export default class ShrineHud {
  private readonly timer: TrialTimer;
  private readonly ladder: TrialLadder;
  private readonly windScore: WindScore;
  private readonly windGauge: WindGauge;
  private readonly mazeMap: MazeMap;
  private readonly mazeTimer: MazeTimer;
  private readonly pathMap: PathMap;
  private readonly mazeChip: MazeChip;
  private readonly windHint: WindHint;
  private readonly hitPops: HitPops;
  private readonly failFlash: FailFlash;
  private readonly facing: THREE.Vector3;

  public constructor(hud: Hud) {
    const status = hud.stack('status');
    const map = hud.stack('map');
    this.timer = new TrialTimer(status);
    this.ladder = new TrialLadder(status);
    this.windScore = new WindScore(status);
    this.windGauge = new WindGauge(map);
    this.mazeMap = new MazeMap(map);
    this.mazeTimer = new MazeTimer(hud);
    this.pathMap = new PathMap(map);
    this.mazeChip = new MazeChip(hud.stack('actions'));
    this.windHint = new WindHint(hud.stack('gear'));
    this.hitPops = new HitPops();
    this.failFlash = new FailFlash();
    this.facing = new THREE.Vector3();
  }

  public get chipEvents(): EventEmitter<MazeChipEvents> {
    return this.mazeChip.events;
  }

  public pop(hit: TrialHit, camera: THREE.Camera): void {
    this.hitPops.pop(hit, camera);
  }

  public flash(): void {
    this.failFlash.flash();
  }

  public update(
    view: TrialHudView | null,
    camera: THREE.Camera,
    playerFacing: number, // yaw
    delta: number,
  ): void {
    camera.getWorldDirection(this.facing);
    const heading = Math.atan2(this.facing.x, -this.facing.z);
    this.timer.show(view?.timer ?? null);
    this.ladder.show(view?.ladder ?? null);
    this.windScore.show(view?.wind ?? null);
    this.windGauge.show(view?.wind ?? null, heading, delta);
    this.windHint.show(view?.wind?.isShown ?? false);
    this.mazeMap.show(view?.mazeMap ?? null, Math.PI - playerFacing);
    this.mazeTimer.show(view?.mazeMap ?? null);
    this.mazeChip.show(view?.mazeMap ?? null);
    this.pathMap.show(view?.pathMap ?? null, delta);
  }

  public destroy(): void {
    this.timer.destroy();
    this.ladder.destroy();
    this.windScore.destroy();
    this.windGauge.destroy();
    this.mazeMap.destroy();
    this.mazeTimer.destroy();
    this.pathMap.destroy();
    this.mazeChip.destroy();
    this.windHint.destroy();
    this.hitPops.destroy();
    this.failFlash.destroy();
  }
}
