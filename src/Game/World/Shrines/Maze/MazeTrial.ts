import * as THREE from 'three';
import { MAZE } from '../../../../Config/maze';
import { SHRINE_COACH } from '../../../../Config/shrineHud';
import type { MazeLook } from '../../../../Types/maze';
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
import MazeTerminal from './MazeTerminal';
import MazeWalls from './MazeWalls';

export default class MazeTrial implements ShrineTrial {
  private static readonly INSIDE_MARGIN = 0.4;

  private readonly walls: MazeWalls;
  private readonly heart: HeartColumn;
  private readonly terminal: MazeTerminal;
  private readonly ring: FloorMarker;
  private readonly heartFoot: THREE.Vector3; // hall-local
  private readonly centre: THREE.Vector3; // hall-local, maze centre at floor level
  private readonly map: MazeMapView;
  private previewLeft: number;
  private peeksLeft: number;
  private peekLeft: number;
  private isSolved: boolean;
  private sinking: number; // time the walls have been sinking, -1 when still or settled

  public readonly events: EventEmitter<ShrineTrialEvents>;
  public readonly reflective: readonly THREE.MeshStandardMaterial[];
  public readonly title: string;
  public readonly hud: TrialHudView;

  public constructor(host: ShrineTrialHost, look: MazeLook) {
    const centre = new THREE.Vector3();
    host.marker(MAZE.marker, centre);
    centre.sub(host.group.position);
    this.centre = centre;
    this.title = SHRINE_COACH.maze.title;
    this.previewLeft = 0;
    this.peeksLeft = 0;
    this.peekLeft = 0;
    this.map = {
      layout: { cells: 0, east: [], north: [], pools: [], lamps: [] },
      version: 0,
      column: 0,
      row: 0,
      isInside: false,
      isOpen: false,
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
    this.walls = new MazeWalls({
      host,
      centre,
      pieces: look.pieces,
      lightmap: look.lightmap,
    });
    this.heartFoot = new THREE.Vector3();
    host.marker(MAZE.heartMarker, this.heartFoot);
    this.heartFoot.sub(host.group.position);
    this.heart = new HeartColumn(host.group, this.heartFoot);
    this.terminal = new MazeTerminal(host.screen, look.screens);
    const { ring } = MAZE.terminal;
    this.ring = new FloorMarker(host.group, ring.radius, ring.color);
    this.ring.moveTo(this.heartFoot, ring.lift);
    this.ring.setTarget(1);
    this.isSolved = false;
    this.sinking = -1;
    this.reroll();
  }

  public get objective(): string | null {
    return this.isSolved ? null : SHRINE_COACH.maze.find;
  }

  public get progress(): number {
    return this.isSolved ? 1 : 0;
  }

  public prompt(feet: THREE.Vector3): string | null {
    const reach = MAZE.heartReach;
    if (this.isSolved || feet.distanceToSquared(this.heartFoot) > reach * reach)
      return null;
    return MAZE.terminal.prompt;
  }

  public interact(): void {
    this.reach();
  }

  public solve(): void {
    this.reach();
  }

  public settle(): void {
    if (this.isSolved) return;
    this.finish();
    this.sinking = -1;
    this.walls.setSunk(MAZE.sink.depth);
    this.walls.dropColliders();
  }

  public restart(): void {
    if (!this.isSolved) this.reroll();
  }

  public reroll(): void {
    const layout = generateMaze(MAZE);
    this.walls.build(layout);
    const { maze } = SHRINE_COACH;
    this.map.layout = layout;
    this.map.version++;
    this.map.isOpen = true;
    this.previewLeft = maze.preview;
    this.peeksLeft = maze.peeks;
    this.peekLeft = 0;
  }

  public toggleMap(): void {
    const { map } = this;
    if (!map.isInside) return;
    if (this.previewLeft > 0 || map.isOpen) {
      map.isOpen = !map.isOpen;
      this.peekLeft = 0;
      return;
    }
    if (this.peeksLeft <= 0) {
      this.events.emit('toast', {
        text: SHRINE_COACH.maze.noLooks,
        kind: 'warn',
        icon: 'eye',
        hold: 3.2,
      });
      return;
    }
    this.peeksLeft--;
    map.isOpen = true;
    this.peekLeft = SHRINE_COACH.maze.peekTime;
  }

  public update(feet: THREE.Vector3 | null, delta: number): void {
    this.heart.update(delta);
    this.ring.update(delta);
    this.walls.update(delta);
    this.sink(delta);
    this.updateMap(feet, delta);
  }

  public destroy(): void {
    this.walls.destroy();
    this.heart.destroy();
    this.terminal.destroy();
    this.ring.destroy();
    this.events.destroy();
  }

  private reach(): void {
    if (this.isSolved) return;
    this.finish();
    this.sinking = 0;
    this.events.emit('toast', {
      text: SHRINE_COACH.maze.sunk,
      kind: 'good',
      icon: 'check',
      hold: 5.2,
    });
  }

  private updateMap(feet: THREE.Vector3 | null, delta: number): void {
    const { map } = this;
    const { cells, cell } = MAZE;
    if (feet) {
      map.column = (feet.x - this.centre.x) / cell + cells / 2;
      map.row = (this.centre.z - feet.z) / cell + cells / 2;
    }
    const margin = MazeTrial.INSIDE_MARGIN / cell;
    map.isInside =
      feet !== null &&
      !this.isSolved &&
      map.column > -margin &&
      map.column < cells + margin &&
      map.row > -margin &&
      map.row < cells + margin;
    if (!map.isInside) return;
    const { maze } = SHRINE_COACH;
    if (this.previewLeft > 0) {
      this.previewLeft -= delta;
      map.note = `${maze.memorise} ${String(Math.max(1, Math.ceil(this.previewLeft)))} s`;
      if (this.previewLeft <= 0) {
        map.isOpen = false;
        this.events.emit('toast', {
          text: `${maze.faded} ${String(this.peeksLeft)} left.`,
          icon: 'eye',
          hold: 5.2,
        });
      }
    } else if (map.isOpen && this.peekLeft > 0) {
      this.peekLeft -= delta;
      map.note = `${maze.closes} ${String(Math.max(1, Math.ceil(this.peekLeft)))} s`;
      if (this.peekLeft <= 0) map.isOpen = false;
    }
    map.chip = this.chipLabel();
  }

  private chipLabel(): string {
    const { chip } = SHRINE_COACH.maze;
    if (this.map.isOpen) return chip.hide;
    if (this.previewLeft > 0) return chip.view;
    return this.peeksLeft > 0
      ? `${chip.look} (${String(this.peeksLeft)} left)`
      : chip.none;
  }

  private finish(): void {
    this.isSolved = true;
    this.heart.setTarget(0);
    this.ring.setTarget(0);
    this.terminal.show(true);
    this.events.emit('solved');
  }

  private sink(delta: number): void {
    if (this.sinking < 0) return;
    const { time, depth } = MAZE.sink;
    this.sinking = Math.min(time, this.sinking + delta);
    const progress = THREE.MathUtils.smoothstep(this.sinking, 0, time);
    this.walls.setSunk(depth * progress);
    if (this.sinking < time) return;
    this.sinking = -1;
    this.walls.dropColliders();
  }
}
