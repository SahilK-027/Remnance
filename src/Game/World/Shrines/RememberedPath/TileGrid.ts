import * as THREE from 'three';
import { REMEMBERED_PATH } from '../../../../Config/rememberedPath';
import {
  SHRINE_EFFECTS,
  SHRINE_RENDER_ORDER,
} from '../../../../Config/shrines';
import colorPatch from '../../../../Shaders/Patches/TileGrid/color.glsl';
import emissivePatch from '../../../../Shaders/Patches/TileGrid/emissive.glsl';
import floorUv from '../../../../Shaders/Patches/TileGrid/floorUv.glsl';
import fragmentPars from '../../../../Shaders/Patches/TileGrid/fragmentPars.glsl';
import glowPatch from '../../../../Shaders/Patches/TileGrid/glow.glsl';
import liftPatch from '../../../../Shaders/Patches/TileGrid/lift.glsl';
import vertexPatch from '../../../../Shaders/Patches/TileGrid/vertex.glsl';
import vertexPars from '../../../../Shaders/Patches/TileGrid/vertexPars.glsl';
import type {
  PathCell,
  TileGridEvents,
  TileGridSetup,
  TileState,
  TrialTileLook,
} from '../../../../Types/rememberedPath';
import type { ShrineShaft } from '../../../../Types/shrines';
import EventEmitter from '../../../Core/EventEmitter';
import { extendShader } from '../../../Utils/shaderPatch';

export default class TileGrid {
  private static readonly SETTLED = 1e-3; // glow gap treated as arrived

  private readonly glow: Float32Array; // drawn rgb per tile
  private readonly target: Float32Array; // rgb each tile eases toward
  private readonly info: Float32Array; // step pulse and wrong-tile mark per tile
  private readonly glowAttribute: THREE.InstancedBufferAttribute;
  private readonly infoAttribute: THREE.InstancedBufferAttribute;
  private readonly stateColors: Map<TileState, THREE.Color>;
  private readonly uniforms: {
    uTileTime: THREE.IUniform<number>;
    uFailTime: THREE.IUniform<number>;
    uFailOrigin: THREE.IUniform<THREE.Vector2>;
    uSolveTime: THREE.IUniform<number>;
    uPulseColor: THREE.IUniform<THREE.Color>;
    uSolveColor: THREE.IUniform<THREE.Color>;
    uFlowColor: THREE.IUniform<THREE.Color>;
    uFloorLightOrigin: THREE.IUniform<THREE.Vector2>;
    uFloorLightScale: THREE.IUniform<THREE.Vector2>;
    uShaftSpots: THREE.IUniform<THREE.Vector3[]>;
    uShaftColor: THREE.IUniform<THREE.Color>;
    uBeaconCell: THREE.IUniform<THREE.Vector2>;
    uBeacon: THREE.IUniform<number>;
    uBeaconColor: THREE.IUniform<THREE.Color>;
    uMarbleSpan: THREE.IUniform<number>;
    uTileSurface: THREE.IUniform<THREE.Texture>;
  };
  private readonly firstX: number; // hall-local x of column 0's centre
  private readonly firstZ: number; // hall-local z of row 0's centre

  private readonly geometry: THREE.BufferGeometry;
  private readonly mesh: THREE.InstancedMesh;
  private readonly depthMaterial: THREE.MeshDepthMaterial; // shadow pass, lifted like the drawn tiles
  private readonly states: TileState[];
  private current: number; // tile last stepped on correctly, -1 none
  private lastCell: number; // tile under the feet, -1 off the floor
  private lockTime: number; // time steps stay ignored after a miss
  private isAnimating: boolean;
  private isPulsing: boolean;
  private beaconTarget: number;

  public readonly events: EventEmitter<TileGridEvents>;
  public readonly cols: number;
  public readonly rows: number;
  public readonly pitch: number;
  public readonly centre: THREE.Vector3; // hall-local
  public readonly material: THREE.MeshStandardMaterial;
  public isSolved: boolean;

  public constructor(setup: TileGridSetup) {
    const { parent, centre, floor, mapping, look, shafts } = setup;
    const { grid } = REMEMBERED_PATH;
    this.cols = grid.cols;
    this.rows = grid.rows;
    this.pitch = grid.tile + grid.gap;
    this.centre = centre.clone();
    this.firstX = centre.x - ((this.cols - 1) / 2) * this.pitch;
    this.firstZ = centre.z + ((this.rows - 1) / 2) * this.pitch;
    const count = this.cols * this.rows;
    this.events = new EventEmitter();
    this.stateColors = new Map(
      Object.entries(grid.states).map(([state, { color, intensity }]) => [
        state as TileState,
        new THREE.Color(color).multiplyScalar(intensity),
      ]),
    );
    this.states = new Array<TileState>(count).fill('idle');
    this.glow = new Float32Array(count * 3);
    this.target = new Float32Array(count * 3);
    this.info = new Float32Array(count * 2);
    this.current = -1;
    this.lastCell = -1;
    this.lockTime = 0;
    this.isAnimating = false;
    this.isPulsing = false;
    this.beaconTarget = 0;
    this.isSolved = false;
    this.uniforms = {
      uTileTime: { value: 0 },
      uFailTime: { value: -1 },
      uFailOrigin: { value: new THREE.Vector2() },
      uSolveTime: { value: -1 },
      uPulseColor: { value: new THREE.Color(grid.pulse) },
      uSolveColor: { value: new THREE.Color(grid.solve) },
      uFlowColor: { value: new THREE.Color(grid.flow) },
      uFloorLightOrigin: { value: mapping.lightOrigin.clone() },
      uFloorLightScale: { value: mapping.lightScale.clone() },
      uShaftSpots: {
        value: TileGrid.shaftSpots(centre.y + grid.height, shafts),
      },
      uShaftColor: {
        value: new THREE.Color(grid.shaftLight.color).multiplyScalar(
          grid.shaftLight.strength,
        ),
      },
      uMarbleSpan: { value: grid.marbleSpan },
      uTileSurface: { value: look.surface },
      uBeaconCell: { value: new THREE.Vector2(-1, -1) },
      uBeacon: { value: 0 },
      uBeaconColor: {
        value: new THREE.Color(REMEMBERED_PATH.markers.start.color),
      },
    };
    this.glowAttribute = new THREE.InstancedBufferAttribute(this.glow, 3);
    this.glowAttribute.setUsage(THREE.DynamicDrawUsage);
    this.infoAttribute = new THREE.InstancedBufferAttribute(this.info, 2);
    this.infoAttribute.setUsage(THREE.DynamicDrawUsage);
    this.geometry = this.createGeometry(look.geometry);
    this.material = this.createMaterial(floor, look);
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, count);
    this.depthMaterial = this.createDepthMaterial();
    this.mesh.customDepthMaterial = this.depthMaterial;
    this.mesh.castShadow = true;
    const matrix = new THREE.Matrix4();
    const point = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      this.tileCentre(i % this.cols, Math.floor(i / this.cols), point);
      this.mesh.setMatrixAt(
        i,
        matrix.makeTranslation(point.x, centre.y + grid.height / 2, point.z),
      );
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.renderOrder = SHRINE_RENDER_ORDER.gridTiles;
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    parent.add(this.mesh);
    for (let i = 0; i < count; i++) this.applyTarget(i, true);
  }

  public get currentCell(): number {
    return this.lastCell;
  }

  public get isLocked(): boolean {
    return this.lockTime > 0 || this.isSolved;
  }

  public index(cell: PathCell): number {
    return cell.row * this.cols + cell.col;
  }

  public tileCentre(
    col: number,
    row: number,
    out: THREE.Vector3,
  ): THREE.Vector3 {
    return out.set(
      this.firstX + col * this.pitch,
      this.centre.y,
      this.firstZ - row * this.pitch,
    );
  }

  public state(cell: PathCell): TileState {
    return this.states[this.index(cell)] ?? 'idle';
  }

  public setState(cell: PathCell, state: TileState): void {
    const index = this.index(cell);
    if (this.states[index] === state) return;
    this.states[index] = state;
    this.applyTarget(index);
  }

  public setAll(state: TileState): void {
    for (let i = 0; i < this.states.length; i++) {
      if (this.states[i] === state) continue;
      this.states[i] = state;
      this.applyTarget(i);
    }
  }

  public markSafe(cell: PathCell): void {
    const index = this.index(cell);
    const previous = this.current;
    if (
      previous !== -1 &&
      previous !== index &&
      this.states[previous] === 'current'
    ) {
      this.states[previous] = 'safe';
      this.applyTarget(previous);
    }
    this.current = index;
    this.setState(cell, 'current');
    this.pulse(cell, 1);
  }

  public clearCurrent(): void {
    this.current = -1;
  }

  public pulse(cell: PathCell, amount: number): void {
    const slot = this.index(cell) * 2;
    if (amount <= (this.info[slot] ?? 0)) return;
    this.info[slot] = amount;
    this.isPulsing = true;
    this.infoAttribute.needsUpdate = true;
  }

  public fail(cell: PathCell): void {
    if (this.isSolved || this.lockTime > 0) return;
    this.current = -1;
    this.setAll('fail');
    this.info[this.index(cell) * 2 + 1] = 1;
    this.infoAttribute.needsUpdate = true;
    this.uniforms.uFailOrigin.value.set(cell.col, cell.row);
    this.uniforms.uFailTime.value = 0;
    this.lockTime = REMEMBERED_PATH.grid.failLock;
    this.events.emit('fail', cell);
  }

  public solve(): void {
    if (this.isSolved) return;
    this.isSolved = true;
    this.lockTime = 0;
    this.clearMarks();
    this.setAll('solved');
    this.uniforms.uSolveTime.value = 0;
    this.events.emit('solve');
  }

  public setBeacon(cell: PathCell): void {
    this.uniforms.uBeaconCell.value.set(cell.col, cell.row);
  }

  public setBeaconTarget(strength: number): void {
    this.beaconTarget = strength;
  }

  public update(feet: THREE.Vector3 | null, delta: number): void {
    const { failWave, solveWave } = REMEMBERED_PATH.grid;
    this.uniforms.uTileTime.value += delta;
    const beacon = this.uniforms.uBeacon;
    beacon.value +=
      (this.beaconTarget - beacon.value) *
      (1 - Math.exp(-REMEMBERED_PATH.markers.ease * delta));
    if (this.lockTime > 0) {
      this.lockTime -= delta;
      if (this.lockTime <= 0) {
        this.lockTime = 0;
        this.current = -1;
        this.setAll('idle');
        this.clearMarks();
        this.events.emit('reset');
      }
    }
    TileGrid.advanceClock(this.uniforms.uFailTime, delta, failWave);
    TileGrid.advanceClock(this.uniforms.uSolveTime, delta, solveWave);
    const cell = feet ? this.cellAt(feet) : -1;
    if (cell !== this.lastCell) {
      this.lastCell = cell;
      if (cell !== -1 && !this.isLocked)
        this.events.emit('step', {
          col: cell % this.cols,
          row: Math.floor(cell / this.cols),
        });
    }
    if (this.isAnimating) this.animate(delta);
    if (this.isPulsing) this.decayPulses(delta);
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.geometry.dispose();
    this.material.dispose();
    this.depthMaterial.dispose();
    this.events.destroy();
  }

  private cellAt(feet: THREE.Vector3): number {
    const { tile, maxStepHeight } = REMEMBERED_PATH.grid;
    if (feet.y - this.centre.y > maxStepHeight) return -1;
    const across = (feet.x - this.firstX) / this.pitch;
    const along = (this.firstZ - feet.z) / this.pitch;
    const col = Math.round(across);
    const row = Math.round(along);
    if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) return -1;
    const half = tile / 2 / this.pitch;
    if (Math.abs(across - col) > half || Math.abs(along - row) > half)
      return -1;
    return row * this.cols + col;
  }

  private applyTarget(index: number, snap = false): void {
    const color = this.stateColors.get(this.states[index] ?? 'idle');
    if (!color) return;
    color.toArray(this.target, index * 3);
    if (!snap) {
      this.isAnimating = true;
      return;
    }
    color.toArray(this.glow, index * 3);
    this.glowAttribute.needsUpdate = true;
  }

  private clearMarks(): void {
    for (let i = 1; i < this.info.length; i += 2) this.info[i] = 0;
    this.infoAttribute.needsUpdate = true;
  }

  private animate(delta: number): void {
    const ease = 1 - Math.exp(-REMEMBERED_PATH.grid.glowRate * delta);
    let isMoving = false;
    for (let i = 0; i < this.glow.length; i++) {
      const glow = this.glow[i] ?? 0;
      const gap = (this.target[i] ?? 0) - glow;
      if (gap === 0) continue;
      if (Math.abs(gap) < TileGrid.SETTLED) this.glow[i] = this.target[i] ?? 0;
      else {
        this.glow[i] = glow + gap * ease;
        isMoving = true;
      }
    }
    this.isAnimating = isMoving;
    this.glowAttribute.needsUpdate = true;
  }

  private decayPulses(delta: number): void {
    const fade = Math.exp(-REMEMBERED_PATH.grid.pulseDecay * delta);
    let isLive = false;
    for (let i = 0; i < this.info.length; i += 2) {
      const pulse = this.info[i] ?? 0;
      if (pulse === 0) continue;
      const next = pulse * fade < 0.01 ? 0 : pulse * fade;
      this.info[i] = next;
      if (next > 0) isLive = true;
    }
    this.isPulsing = isLive;
    this.infoAttribute.needsUpdate = true;
  }

  private createGeometry(source: THREE.BufferGeometry): THREE.BufferGeometry {
    const geometry = source.clone();
    const count = this.cols * this.rows;
    const cells = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      cells[i * 2] = i % this.cols;
      cells[i * 2 + 1] = Math.floor(i / this.cols);
    }
    geometry.setAttribute('aTileGlow', this.glowAttribute);
    geometry.setAttribute('aTileInfo', this.infoAttribute);
    geometry.setAttribute(
      'aTileCell',
      new THREE.InstancedBufferAttribute(cells, 2),
    );
    return geometry;
  }

  private createMaterial(
    floor: THREE.MeshStandardMaterial,
    look: TrialTileLook,
  ): THREE.MeshStandardMaterial {
    const material = floor.clone();
    material.color.set(0xffffff);
    material.map = look.marble;
    material.normalMap = look.normal;
    material.roughnessMap = look.surface;
    material.aoMap = look.surface;
    material.roughness = 1;
    material.metalness = 0;
    material.envMapIntensity = REMEMBERED_PATH.grid.reflection;
    material.defines = {
      ...material.defines,
      SHAFT_SPOTS: this.uniforms.uShaftSpots.value.length,
    };
    extendShader(material, 'tileGrid', (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', `${vertexPars}\nvoid main() {`)
        .replace('#include <uv_vertex>', `${floorUv}\n#include <uv_vertex>`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n${liftPatch}\n${vertexPatch}`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `${fragmentPars}\nvoid main() {`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>\n${colorPatch}`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>\n${emissivePatch}`,
        )
        .replace(
          '#include <dithering_fragment>',
          `#include <dithering_fragment>\n${glowPatch}`,
        );
    });
    return material;
  }

  private createDepthMaterial(): THREE.MeshDepthMaterial {
    const material = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
    });
    extendShader(material, 'tileGridDepth', (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', `${vertexPars}\nvoid main() {`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n${liftPatch}`,
        );
    });
    return material;
  }

  private static shaftSpots(
    top: number,
    shafts: readonly ShrineShaft[],
  ): THREE.Vector3[] {
    const { bottomRadius } = SHRINE_EFFECTS.shafts;
    return shafts
      .filter(({ bottom }) => bottom[1] < top)
      .map(({ top: from, bottom: to }) => {
        const along = (from[1] - top) / (from[1] - to[1]);
        return new THREE.Vector3(
          THREE.MathUtils.lerp(from[0], to[0], along),
          THREE.MathUtils.lerp(from[2], to[2], along),
          bottomRadius,
        );
      });
  }

  private static advanceClock(
    clock: THREE.IUniform<number>,
    delta: number,
    length: number,
  ): void {
    if (clock.value < 0) return;
    clock.value = clock.value + delta > length ? -1 : clock.value + delta;
  }
}
