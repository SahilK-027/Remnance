import * as THREE from 'three';
import { MAZE } from '../../../../Config/maze';
import type { MazeLook } from '../../../../Types/maze';
import type {
  ShrineTrial,
  ShrineTrialEvents,
  ShrineTrialHost,
} from '../../../../Types/shrines';
import EventEmitter from '../../../Core/EventEmitter';
import { generateMaze } from './generateMaze';
import HeartColumn from './HeartColumn';
import MazeTerminal from './MazeTerminal';
import MazeWalls from './MazeWalls';

export default class MazeTrial implements ShrineTrial {
  private readonly walls: MazeWalls;
  private readonly heart: HeartColumn; // the light over the heart, seen from anywhere in the maze
  private readonly terminal: MazeTerminal; // the heart terminal, pressed to lower the walls
  private readonly heartFoot: THREE.Vector3; // hall-local
  private isSolved: boolean;
  private sinking: number; // s the walls have been sinking, -1 when still or settled

  public readonly events: EventEmitter<ShrineTrialEvents>;
  public readonly reflective: readonly THREE.MeshStandardMaterial[];

  public constructor(host: ShrineTrialHost, look: MazeLook) {
    const centre = new THREE.Vector3();
    host.marker(MAZE.marker, centre);
    centre.sub(host.group.position);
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
    this.isSolved = false;
    this.sinking = -1;
    this.reroll();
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
    this.walls.build(generateMaze(MAZE));
  }

  public update(...[, delta]: [THREE.Vector3 | null, number]): void {
    this.heart.update(delta);
    this.walls.update(delta);
    this.sink(delta);
  }

  public destroy(): void {
    this.walls.destroy();
    this.heart.destroy();
    this.terminal.destroy();
    this.events.destroy();
  }

  private reach(): void {
    if (this.isSolved) return;
    this.finish();
    this.sinking = 0;
  }

  private finish(): void {
    this.isSolved = true;
    this.heart.setTarget(0);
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
