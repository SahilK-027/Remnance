import * as THREE from 'three';
import { MAZE } from '../../../../Config/maze';
import { SHRINE_COACH } from '../../../../Config/shrineHud';
import type {
  MazeLayout,
  MazeLook,
  MazePhase,
  MazePlan,
} from '../../../../Types/maze';
import type { MazeMapView, TrialHudView } from '../../../../Types/shrineHud';
import type {
  ShrineTrial,
  ShrineTrialEvents,
  ShrineTrialHost,
} from '../../../../Types/shrines';
import EventEmitter from '../../../Core/EventEmitter';
import FloorMarker from '../RememberedPath/FloorMarker';
import { generateMaze } from './generateMaze';
import HeartColumn from './HeartColumn';
import MazeBarriers from './MazeBarriers';
import MazeDust from './MazeDust';
import MazeFloor from './MazeFloor';
import MazeSequence from './MazeSequence';
import MazeSignal from './MazeSignal';
import MazeTerminal from './MazeTerminal';
import MazeWalls from './MazeWalls';
import { SINK_TOTAL } from './mazeMotion';
import { planMaze } from './planMaze';
import StartTerminal from './StartTerminal';

interface PlannedMaze {
  readonly layout: MazeLayout;
  readonly plan: MazePlan;
}

export default class MazeTrial implements ShrineTrial {
  private static readonly HALF = (MAZE.cells * MAZE.cell) / 2;

  private readonly host: ShrineTrialHost;
  private readonly sequence: MazeSequence;
  private readonly walls: MazeWalls;
  private readonly floor: MazeFloor;
  private readonly dust: MazeDust;
  private readonly signal: MazeSignal;
  private readonly barriers: MazeBarriers;
  private readonly heart: HeartColumn;
  private readonly terminal: MazeTerminal;
  private readonly startTerminal: StartTerminal;
  private readonly ring: FloorMarker;
  private readonly startRing: FloorMarker;
  private readonly heartFoot: THREE.Vector3; // hall-local
  private readonly startFoot: THREE.Vector3; // hall-local
  private readonly centre: THREE.Vector3; // hall-local, maze centre at floor level
  private readonly map: MazeMapView;
  private readonly feet: THREE.Vector3; // from the maze centre
  private readonly worldFeet: THREE.Vector3;
  private phase: MazePhase;
  private current: PlannedMaze; // the maze that stands
  private next: PlannedMaze;
  private isFirst: boolean; // the start terminal was not used yet
  private hasEntered: boolean;
  private wasInPoison: boolean;
  private looksLeft: number;
  private lookLeft: number;
  private hintLeft: number; // time until the closed gates may show their hint again

  public readonly events: EventEmitter<ShrineTrialEvents>;
  public readonly reflective: readonly THREE.MeshStandardMaterial[];
  public readonly title: string;
  public readonly hud: TrialHudView;

  public constructor(host: ShrineTrialHost, look: MazeLook) {
    const { ring, colors } = MAZE.terminal;
    const { start } = MAZE;
    this.host = host;
    this.centre = MazeTrial.spotOf(host, MAZE.marker);
    this.heartFoot = MazeTrial.spotOf(host, MAZE.heartMarker);
    this.startFoot = new THREE.Vector3(start.x, 0, start.z);
    this.title = SHRINE_COACH.maze.title;
    this.feet = new THREE.Vector3();
    this.worldFeet = new THREE.Vector3();
    this.phase = 'ready';
    this.isFirst = true;
    this.hasEntered = false;
    this.wasInPoison = false;
    this.looksLeft = 0;
    this.lookLeft = 0;
    this.hintLeft = 0;
    this.current = MazeTrial.createMaze();
    this.next = this.current;
    this.map = {
      layout: this.current.layout,
      version: 0,
      column: 0,
      row: 0,
      heading: null,
      isInside: false,
      isOpen: false,
      left: 0,
      whole: MAZE.motion.map,
      note: '',
      chip: '',
    };
    this.hud = {
      timer: null,
      ladder: null,
      pathMap: null,
      mazeMap: this.map,
      wind: null,
    };
    this.events = new EventEmitter();
    this.reflective = [];
    this.sequence = new MazeSequence();
    const { uniforms } = this.sequence;
    const { group } = host;
    this.walls = new MazeWalls({
      host,
      parent: group,
      centre: this.centre,
      pieces: look.pieces,
      lightmap: look.lightmap,
      uniforms,
    });
    this.floor = new MazeFloor(group, this.centre, uniforms);
    this.dust = new MazeDust(group, this.centre, uniforms);
    this.signal = new MazeSignal(group, this.centre, uniforms);
    this.barriers = new MazeBarriers(group, this.centre, uniforms);
    this.heart = new HeartColumn(group, this.heartFoot);
    this.terminal = new MazeTerminal(host.screen, look.screens);
    this.ring = new FloorMarker(group, ring.radius, colors.ready);
    this.ring.moveTo(this.heartFoot, ring.lift);
    this.ring.setTarget(1);
    const faced = MazeTrial.spotOf(host, start.faces).sub(this.startFoot);
    this.startTerminal = new StartTerminal(
      host.placeTerminal(this.startFoot, Math.atan2(faced.x, faced.z)),
    );
    this.startRing = new FloorMarker(
      group,
      start.ring.radius,
      start.ring.color,
    );
    this.startRing.moveTo(this.startFoot, start.ring.lift);
    this.startRing.setTarget(1);
    this.setSequence();
    this.walls.colliders.setGates(true);
    this.place();
  }

  public get isLooking(): boolean {
    return this.lookLeft > 0;
  }

  public get objective(): string | null {
    const { maze } = SHRINE_COACH;
    switch (this.phase) {
      case 'ready':
        return maze.use;
      case 'changing':
        return maze.remember;
      case 'open':
        return this.hasEntered ? maze.find : maze.enter;
      case 'solved':
        return null;
    }
  }

  public get progress(): number {
    return this.phase === 'solved' ? 1 : 0;
  }

  public prompt(feet: THREE.Vector3): string | null {
    const { start, heartReach, terminal } = MAZE;
    if (this.canStart && MazeTrial.isNear(feet, this.startFoot, start.reach))
      return this.isFirst ? start.prompt.first : start.prompt.again;
    if (
      this.isInMaze &&
      !this.isLooking &&
      MazeTrial.isNear(feet, this.heartFoot, heartReach)
    )
      return terminal.prompt;
    return null;
  }

  public interact(): void {
    if (this.canStart) this.begin();
    else if (this.isInMaze) this.solve();
  }

  public solve(): void {
    if (this.phase === 'solved') return;
    const isStanding =
      this.phase === 'open' || (this.phase === 'ready' && !this.isFirst);
    this.complete(isStanding);
    this.events.emit('toast', {
      text: SHRINE_COACH.maze.sunk,
      kind: 'good',
      icon: 'check',
      hold: SINK_TOTAL + 5,
    });
  }

  public settle(): void {
    if (this.phase !== 'solved') this.complete(false);
  }

  public restart(): void {
    if (this.phase === 'solved' || this.phase === 'ready') return;
    this.sequence.halt();
    this.endMaze();
  }

  public onReflected(): void {
    if (this.phase === 'ready' && this.isFirst) this.sequence.hideWalls();
  }

  public toggleMap(): void {
    if (!this.isInMaze || this.isLooking) return;
    if (this.looksLeft <= 0) {
      this.events.emit('toast', {
        text: SHRINE_COACH.maze.noLooks,
        kind: 'warn',
        icon: 'eye',
        hold: 4,
      });
      return;
    }
    this.looksLeft--;
    this.lookLeft = MAZE.look;
    this.openMap(SHRINE_COACH.maze.you, MAZE.look);
  }

  public update(feet: THREE.Vector3 | null, delta: number): void {
    this.sequence.update(delta);
    this.walls.update(delta);
    this.floor.update();
    this.dust.update();
    this.signal.update();
    this.barriers.update();
    this.heart.update(delta);
    this.ring.update(delta);
    this.startRing.update(delta);
    this.hintLeft -= delta;
    if (feet) {
      this.worldFeet.copy(feet).add(this.host.group.position);
      this.feet.copy(feet).sub(this.centre);
      this.follow();
    }
    this.updateMap(delta);
  }

  public destroy(): void {
    this.sequence.destroy();
    this.walls.destroy();
    this.floor.destroy();
    this.dust.destroy();
    this.signal.destroy();
    this.barriers.destroy();
    this.heart.destroy();
    this.terminal.destroy();
    this.startTerminal.destroy();
    this.ring.destroy();
    this.startRing.destroy();
    this.events.destroy();
  }

  private get isInMaze(): boolean {
    return this.phase === 'open' && this.hasEntered;
  }

  private get canStart(): boolean {
    return (
      this.phase === 'ready' || (this.phase === 'open' && !this.hasEntered)
    );
  }

  private get distance(): number {
    return Math.max(Math.abs(this.feet.x), Math.abs(this.feet.z));
  }

  private get isAtGate(): boolean {
    const { distance } = this;
    const aside = Math.min(Math.abs(this.feet.x), Math.abs(this.feet.z));
    return (
      distance > MazeTrial.HALF &&
      distance < MazeTrial.HALF + MAZE.gate.reach &&
      aside < MAZE.cell / 2
    );
  }

  private static spotOf(host: ShrineTrialHost, name: string): THREE.Vector3 {
    const spot = new THREE.Vector3();
    host.marker(name, spot);
    return spot.sub(host.group.position);
  }

  private static createMaze(): PlannedMaze {
    const layout = generateMaze(MAZE);
    return { layout, plan: planMaze(layout) };
  }

  private static isNear(
    feet: THREE.Vector3,
    spot: THREE.Vector3,
    reach: number,
  ): boolean {
    return feet.distanceToSquared(spot) < reach * reach;
  }

  private setSequence(): void {
    const { events } = this.sequence;
    events.on('wallsMoved', (move) => {
      this.events.emit('wallsMoved', move);
    });
    events.on('swapped', () => {
      this.current = this.next;
      this.place();
    });
    events.on('mapShown', () => {
      this.walls.pools.setHarmful(true);
      this.openMap(SHRINE_COACH.maze.start, MAZE.motion.map);
    });
    events.on('mapClosed', () => {
      this.map.isOpen = false;
    });
    events.on('opened', () => {
      this.looksLeft = 1;
      this.walls.colliders.setGates(false);
      this.setPhase('open');
    });
    events.on('sunk', () => {
      this.walls.colliders.lieDown(this.current.plan);
    });
  }

  private place(): void {
    const { layout, plan } = this.current;
    this.walls.place(plan, layout);
    this.dust.scatter(plan.segments);
    this.map.layout = layout;
    this.map.version++;
  }

  private setPhase(phase: MazePhase): void {
    this.phase = phase;
    this.startTerminal.show(phase);
  }

  private begin(): void {
    const old = this.isFirst ? null : this.current;
    this.next = this.isFirst ? this.current : MazeTrial.createMaze();
    const { layout, plan } = this.next;
    this.setPhase('changing');
    this.walls.pools.setHarmful(false);
    this.walls.colliders.setGates(true);
    this.walls.colliders.stand(plan, layout);
    this.floor.setSinking(old?.plan ?? null, old?.layout ?? null);
    this.floor.setRising(plan, layout);
    this.sequence.change(this.isFirst);
    this.isFirst = false;
    this.events.emit('toast', {
      text: SHRINE_COACH.maze.changing,
      icon: 'eye',
      hold: 3.4,
      isTakingOver: true,
    });
  }

  private fail(text: string): void {
    this.sequence.close();
    this.endMaze();
    this.events.emit('toast', { text, kind: 'warn', icon: 'eye', hold: 6 });
  }

  private endMaze(): void {
    this.hasEntered = false;
    this.looksLeft = 0;
    this.lookLeft = 0;
    this.map.isOpen = false;
    this.walls.colliders.setGates(true);
    this.setPhase('ready');
  }

  private complete(isStanding: boolean): void {
    if (!isStanding) this.sequence.halt();
    const { layout, plan } = this.current;
    this.lookLeft = 0;
    this.map.isOpen = false;
    this.walls.pools.setHarmful(false);
    this.walls.colliders.setGates(false);
    this.floor.setSinking(plan, layout);
    this.floor.setRising(null, null);
    if (isStanding) this.sequence.finish();
    else this.sequence.settle();
    this.heart.setTarget(0);
    this.ring.setTarget(0);
    this.startRing.setTarget(0);
    this.terminal.show(true);
    this.setPhase('solved');
    this.events.emit('solved');
  }

  private follow(): void {
    const { maze } = SHRINE_COACH;
    const { gate } = MAZE;
    const { distance } = this;
    if (this.phase === 'open' && distance < MazeTrial.HALF - gate.margin)
      this.hasEntered = true;
    const isInPoison = this.host.isInHazard(this.worldFeet);
    const hasFallen = isInPoison && !this.wasInPoison;
    this.wasInPoison = isInPoison;
    if (hasFallen) {
      if (this.phase === 'open') this.fail(maze.poisoned);
      else
        this.events.emit('toast', {
          text: maze.fell,
          kind: 'warn',
          icon: 'eye',
          hold: 4,
        });
      return;
    }
    if (this.isInMaze && distance > MazeTrial.HALF + gate.leave)
      this.fail(maze.left);
    if (this.phase !== 'ready' || this.hintLeft > 0 || !this.isAtGate) return;
    this.hintLeft = maze.closedEvery;
    this.events.emit('toast', {
      text: maze.closed,
      kind: 'warn',
      icon: 'eye',
      hold: 4,
    });
  }

  private openMap(note: string, whole: number): void {
    this.map.note = note;
    this.map.whole = whole;
    this.map.left = whole;
    this.map.isOpen = true;
  }

  private updateMap(delta: number): void {
    const { map } = this;
    const { chip } = SHRINE_COACH.maze;
    map.isInside = this.isInMaze;
    map.chip = this.looksLeft > 0 ? chip.look : chip.none;
    this.placeArrow();
    if (this.phase === 'changing') map.left = this.sequence.mapLeft;
    if (!this.isLooking) return;
    this.lookLeft -= delta;
    map.left = Math.max(0, this.lookLeft);
    if (this.lookLeft <= 0) map.isOpen = false;
  }

  private placeArrow(): void {
    const { map } = this;
    const { x, z } = this.feet;
    const { cells, cell, gate } = MAZE;
    if (this.distance <= MazeTrial.HALF) {
      map.column = x / cell + cells / 2;
      map.row = cells / 2 - z / cell;
      map.heading = null;
      return;
    }
    const isSide = Math.abs(x) > Math.abs(z);
    const far = cells + gate.mapGap;
    if (isSide) {
      map.column = x > 0 ? far : -gate.mapGap;
      map.row = cells / 2;
      map.heading = (-Math.sign(x) * Math.PI) / 2;
    } else {
      map.column = cells / 2;
      map.row = z > 0 ? -gate.mapGap : far;
      map.heading = z > 0 ? 0 : Math.PI;
    }
  }
}
