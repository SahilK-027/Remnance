import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { SHRINE_COACH } from '../../../../Config/shrineHud';
import { WIND_TRIAL } from '../../../../Config/windTrial';
import type { ToastRequest } from '../../../../Types/hud';
import type { TrialHudView, WindHudView } from '../../../../Types/shrineHud';
import type {
  ShrineTrial,
  ShrineTrialEvents,
  ShrineTrialHost,
} from '../../../../Types/shrines';
import type {
  WindRoll,
  WindSide,
  WindTrialState,
} from '../../../../Types/windTrial';
import EventEmitter from '../../../Core/EventEmitter';
import FloorMarker from '../RememberedPath/FloorMarker';
import RackArrows from './RackArrows';
import { halfStep, rollWind } from './rollWind';
import TargetChains from './TargetChains';
import WindFans from './WindFans';
import WindTarget from './WindTarget';
import WindTerminal from './WindTerminal';

export default class WindTrial implements ShrineTrial {
  private readonly mark: THREE.Vector3; // hall-local
  private readonly terminalFoot: THREE.Vector3; // hall-local
  private readonly depths: number[]; // hall-local z of each round's target
  private readonly feet: THREE.Vector3; // hall-local, latest
  private readonly facing: THREE.Vector3;
  private readonly placement: THREE.Vector3;
  private readonly chains: TargetChains;
  private readonly fans: WindFans;
  private readonly rackArrows: RackArrows;
  private readonly terminal: WindTerminal;
  private readonly ring: FloorMarker;
  private readonly pending: number[];
  private roll: WindRoll | null;
  private state: WindTrialState;
  private round: number;
  private roundArrows: number;
  private arrowsLeft: number;
  private score: number;
  private shiftTo: number;
  private windTo: number; // m/s along hall x, signed
  private isLastShotClose: boolean;
  private hasFeet: boolean;
  private readonly view: WindHudView;
  private gaugeLeft: number; // s the gauge stays after a pass, -1 when not counting
  private gateLeft: number;

  public readonly events: EventEmitter<ShrineTrialEvents>;
  public readonly reflective: readonly THREE.MeshStandardMaterial[];
  public readonly title: string;
  public readonly hud: TrialHudView;
  public readonly target: WindTarget;
  public readonly drift: THREE.Vector3;
  public wind: number;

  public constructor(host: ShrineTrialHost, arrow: GLTF) {
    const origin = host.group.position;
    this.mark = new THREE.Vector3();
    host.marker(WIND_TRIAL.mark.marker, this.mark);
    this.mark.sub(origin);
    this.terminalFoot = new THREE.Vector3();
    host.marker(WIND_TRIAL.terminal.marker, this.terminalFoot);
    this.terminalFoot.sub(origin);
    const point = new THREE.Vector3();
    this.depths = WIND_TRIAL.rounds.map((round) => {
      host.marker(round.marker, point);
      return point.z - origin.z;
    });
    this.feet = new THREE.Vector3();
    this.facing = new THREE.Vector3();
    this.placement = new THREE.Vector3();
    this.events = new EventEmitter();
    this.reflective = [];
    this.target = new WindTarget(host.group);
    this.target.events.on('struck', this.handleStruck);
    this.chains = new TargetChains(host);
    this.fans = new WindFans(host);
    this.rackArrows = new RackArrows(host.group, arrow);
    this.terminal = new WindTerminal(host.screen);
    const { ring } = WIND_TRIAL.terminal;
    this.ring = new FloorMarker(host.group, ring.radius, ring.color);
    this.ring.moveTo(this.terminalFoot, ring.lift);
    this.pending = [];
    this.roll = null;
    this.state = 'ready';
    this.round = 0;
    this.roundArrows = 0;
    this.arrowsLeft = 0;
    this.score = 0;
    this.shiftTo = 0;
    this.drift = new THREE.Vector3();
    this.wind = 0;
    this.windTo = 0;
    this.isLastShotClose = false;
    this.hasFeet = false;
    this.title = SHRINE_COACH.wind.title;
    this.gaugeLeft = -1;
    this.gateLeft = 0;
    this.view = {
      isShown: false,
      round: 1,
      rounds: WIND_TRIAL.arrows.length,
      distance: 0,
      speed: 0,
      side: 1,
      score: 0,
      passScore: WIND_TRIAL.passScore,
      arrowsLeft: 0,
      arrows: WIND_TRIAL.arrows.reduce((sum, count) => sum + count, 0),
    };
    this.hud = {
      timer: null,
      ladder: null,
      pathMap: null,
      mazeMap: null,
      wind: this.view,
    };
    this.calmWind();
    this.showTerminal();
  }

  public get isSolved(): boolean {
    return this.state === 'passed';
  }

  public get isDrifting(): boolean {
    return this.state === 'running' || this.state === 'shift';
  }

  public get push(): THREE.Vector2 {
    return this.fans.push;
  }

  public get objective(): string | null {
    switch (this.state) {
      case 'ready':
        return SHRINE_COACH.wind.begin;
      case 'failed':
        return SHRINE_COACH.wind.retry;
      case 'running':
      case 'shift':
      case 'passed':
        return null;
    }
  }

  public get progress(): number {
    if (this.state === 'passed') return 1;
    return Math.min(1, this.score / WIND_TRIAL.passScore);
  }

  public prompt(feet: THREE.Vector3): string | null {
    const { reach, prompts } = WIND_TRIAL.terminal;
    if (feet.distanceToSquared(this.terminalFoot) > reach * reach) return null;
    switch (this.state) {
      case 'ready':
        return prompts.ready;
      case 'running':
      case 'shift':
        return prompts.running;
      case 'failed':
        return prompts.failed;
      case 'passed':
        return null;
    }
  }

  public interact(): void {
    this.start();
  }

  public start(): void {
    if (this.state === 'passed') return;
    this.roll = rollWind(this.mark, this.depths);
    this.score = 0;
    this.arrowsLeft = WIND_TRIAL.arrows.reduce((sum, count) => sum + count, 0);
    this.pending.length = 0;
    this.chains.raiseAll();
    this.round = 0;
    this.shiftTo = 0;
    this.state = 'shift';
    this.gaugeLeft = -1;
    this.view.isShown = true;
    this.say({ text: SHRINE_COACH.wind.start, icon: 'eye', hold: 4.2 });
    this.beginRound(0);
  }

  public settle(): void {
    this.solve();
  }

  public solve(): void {
    const wasPassed = this.state === 'passed';
    this.state = 'passed';
    this.view.isShown = false;
    this.gaugeLeft = -1;
    this.pending.length = 0;
    this.chains.raiseAll();
    this.calmWind();
    this.showTerminal();
    if (!wasPassed) this.events.emit('solved');
  }

  public canFire(): boolean {
    if (this.state === 'shift') return false;
    if (this.state !== 'running') return true;
    if (this.roundArrows <= 0 || !this.hasFeet) return false;
    const reach = WIND_TRIAL.mark.radius;
    const dx = this.feet.x - this.mark.x;
    const dz = this.feet.z - this.mark.z;
    if (this.isTooClose()) {
      this.gate(SHRINE_COACH.wind.tooClose);
      return false;
    }
    if (dx * dx + dz * dz > reach * reach) {
      this.gate(SHRINE_COACH.wind.offMark);
      return false;
    }
    return true;
  }

  public fired(): void {
    if (this.state !== 'running') return;
    this.isLastShotClose = this.isTooClose();
    this.roundArrows -= 1;
    this.arrowsLeft -= 1;
    this.pending.push(0);
    this.showTerminal();
  }

  public missed(): void {
    if (this.pending.length === 0) return;
    const { miss } = SHRINE_COACH.wind;
    this.events.emit('hit', {
      text: miss,
      at: this.target.faceCentre,
      isBig: false,
      isMiss: true,
    });
    this.resolve(0);
  }

  public restart(): void {
    return;
  }

  public update(feet: THREE.Vector3 | null, delta: number): void {
    this.hasFeet = feet !== null;
    if (feet) this.feet.copy(feet);
    this.agePending(delta);
    if (this.state === 'shift') this.updateShift();
    this.wind +=
      (this.windTo - this.wind) * Math.min(1, delta * WIND_TRIAL.windEase);
    this.drift.set(this.wind * WIND_TRIAL.driftPerWind, 0, 0);
    this.fans.update(delta, this.wind, feet);
    this.chains.update(delta, this.wind);
    this.target.hang(
      this.chains.drop(this.round),
      !this.chains.isUp(this.round),
    );
    this.target.update(delta);
    this.ring.update(delta);
    this.updateView(delta);
  }

  public destroy(): void {
    this.target.events.off('struck', this.handleStruck);
    this.target.destroy();
    this.fans.destroy();
    this.rackArrows.destroy();
    this.terminal.destroy();
    this.ring.destroy();
    this.events.destroy();
  }

  private readonly handleStruck = (points: number): void => {
    if (this.pending.length === 0) return;
    const scored = this.isLastShotClose ? 0 : points;
    const { rim, bigFrom } = SHRINE_COACH.wind;
    this.events.emit('hit', {
      text: scored > 0 ? `+${String(scored)}` : rim,
      at: this.target.struckAt,
      isBig: scored >= bigFrom,
      isMiss: false,
    });
    this.resolve(scored);
  };

  private updateView(delta: number): void {
    const { view } = this;
    this.gateLeft = Math.max(0, this.gateLeft - delta);
    view.speed = Math.abs(this.windTo);
    if (this.windTo !== 0) view.side = Math.sign(this.windTo);
    view.score = this.score;
    view.arrowsLeft = this.arrowsLeft;
    if (this.gaugeLeft < 0) return;
    this.gaugeLeft -= delta;
    if (this.gaugeLeft <= 0) {
      this.gaugeLeft = -1;
      view.isShown = false;
    }
  }

  private gate(text: string): void {
    if (this.gateLeft > 0) return;
    this.gateLeft = SHRINE_COACH.wind.gateEvery;
    this.say({ text, kind: 'warn', icon: 'steps', hold: 2.4 });
  }

  private say(toast: ToastRequest): void {
    this.events.emit('toast', toast);
  }

  private beginRound(index: number): void {
    const round = this.roll?.rounds[index];
    if (!round) return;
    if (index > 0) {
      const text = SHRINE_COACH.wind.turns
        .replace('{round}', String(index + 1))
        .replace('{rounds}', String(WIND_TRIAL.arrows.length));
      this.say({ text, icon: 'shrine', hold: 3 });
    }
    this.view.round = index + 1;
    this.view.distance = Math.round(round.distance);
    this.round = index;
    this.roundArrows = WIND_TRIAL.arrows[index] ?? 0;
    this.windTo = round.side * round.speed;
    this.placement.set(round.x, round.y, round.z);
    this.facing.copy(this.mark);
    this.target.place(this.placement, round.radius, this.facing);
    this.chains.fit(index, round.x, round.y + round.radius);
    this.chains.lower(index, false);
    this.showTerminal();
  }

  private resolve(points: number): void {
    this.pending.shift();
    this.score += points;
    this.showTerminal();
    if (this.state !== 'running') return;
    if (this.score >= WIND_TRIAL.passScore) {
      this.pass();
      return;
    }
    if (this.pending.length > 0) return;
    if (this.roundArrows > 0) {
      this.gust();
      return;
    }
    if (this.arrowsLeft <= 0) {
      this.fail();
      return;
    }
    this.state = 'shift';
    this.shiftTo = this.round + 1;
    this.chains.raise(this.round);
  }

  private gust(): void {
    const band = WIND_TRIAL.rounds[this.round]?.wind;
    if (!band) return;
    const previous = Math.abs(this.windTo);
    let speed = previous;
    for (
      let i = 0;
      i < 8 && Math.abs(speed - previous) < WIND_TRIAL.gustStep;
      i++
    )
      speed = halfStep(band[0] + Math.random() * (band[1] - band[0]));
    const side: WindSide = Math.random() < 0.5 ? -1 : 1;
    this.windTo = side * speed;
  }

  private updateShift(): void {
    if (this.round !== this.shiftTo) {
      if (!this.chains.isUp(this.round)) return;
      this.beginRound(this.shiftTo);
    }
    if (!this.chains.isDown(this.shiftTo)) return;
    this.state = 'running';
    this.showTerminal();
  }

  private agePending(delta: number): void {
    if (this.pending.length === 0) return;
    for (let i = 0; i < this.pending.length; i++)
      this.pending[i] = (this.pending[i] ?? 0) + delta;
    if ((this.pending[0] ?? 0) > WIND_TRIAL.shotTimeout) this.resolve(0);
  }

  private pass(): void {
    this.state = 'passed';
    this.gaugeLeft = SHRINE_COACH.wind.passHold;
    this.target.flare(1.4);
    this.chains.raise(this.round);
    this.calmWind();
    this.showTerminal();
    this.events.emit('solved');
  }

  private fail(): void {
    this.state = 'failed';
    this.view.isShown = false;
    this.say({
      text: SHRINE_COACH.wind.outOfArrows.replace(
        '{score}',
        String(this.score),
      ),
      kind: 'warn',
      icon: 'tile',
      hold: 5.2,
    });
    this.chains.raise(this.round);
    this.calmWind();
    this.showTerminal();
  }

  private isTooClose(): boolean {
    const minimum = WIND_TRIAL.minShotDistance;
    const position = this.target.position;
    const dx = this.feet.x - position.x;
    const dz = this.feet.z - position.z;
    return dx * dx + dz * dz < minimum * minimum;
  }

  private calmWind(): void {
    this.windTo = 0;
  }

  private showTerminal(): void {
    this.terminal.show(this.state, this.round + 1, this.score, this.arrowsLeft);
    const isWaiting = this.state === 'ready' || this.state === 'failed';
    this.ring.setTarget(isWaiting ? 1 : 0);
  }
}
