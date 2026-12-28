import * as THREE from 'three';
import { REMEMBERED_PATH } from '../../../../Config/rememberedPath';
import { SHRINE_RENDER_ORDER } from '../../../../Config/shrines';
import auraFragment from '../../../../Shaders/Shrine/gridAura.frag';
import motesFragment from '../../../../Shaders/Shrine/gridMotes.frag';
import motesVertex from '../../../../Shaders/Shrine/gridMotes.vert';
import planeVertex from '../../../../Shaders/Shrine/gridPlane.vert';
import underlayFragment from '../../../../Shaders/Shrine/gridUnderlay.frag';
import type TileGrid from './TileGrid';

export default class GridFrame {
  private readonly grid: TileGrid;
  private readonly group: THREE.Group;
  private readonly time: THREE.IUniform<number>;
  private readonly solved: THREE.IUniform<number>;
  private readonly lamps: THREE.InstancedMesh; // one pair per row, lit as Inyo advances
  private readonly lampColors: {
    off: THREE.Color;
    on: THREE.Color;
    gold: THREE.Color;
  };
  private readonly disposables: (THREE.BufferGeometry | THREE.Material)[];
  private solvedTarget: number;
  private reached: number;

  public constructor(
    parent: THREE.Object3D,
    grid: TileGrid,
    lamp: THREE.BufferGeometry,
  ) {
    const { frame } = REMEMBERED_PATH;
    this.grid = grid;
    this.group = new THREE.Group();
    this.group.position.copy(grid.centre);
    this.time = { value: 0 };
    this.solved = { value: 0 };
    this.solvedTarget = 0;
    this.reached = 0;
    this.disposables = [];
    this.lampColors = {
      off: new THREE.Color(frame.dormant).multiplyScalar(frame.lampOff),
      on: new THREE.Color(frame.lit).multiplyScalar(frame.lampOn),
      gold: new THREE.Color(frame.gold).multiplyScalar(frame.lampGold),
    };
    const width = grid.cols * grid.pitch;
    const length = grid.rows * grid.pitch;
    this.addUnderlay(width, length);
    this.addAura(width, length);
    this.addMotes(width, length);
    this.lamps = this.createLamps(lamp);
    this.group.add(this.lamps);
    this.paintLamps(0, false);
    parent.add(this.group);
  }

  public setProgress(rows: number): void {
    if (rows === this.reached) return;
    this.reached = rows;
    this.paintLamps(rows, false);
  }

  public setSolved(isSolved: boolean): void {
    this.solvedTarget = isSolved ? 1 : 0;
    this.paintLamps(isSolved ? this.grid.rows : this.reached, isSolved);
  }

  public update(delta: number): void {
    this.time.value += delta;
    this.solved.value +=
      (this.solvedTarget - this.solved.value) *
      Math.min(1, delta * REMEMBERED_PATH.frame.solveEase);
  }

  public destroy(): void {
    this.group.removeFromParent();
    this.lamps.dispose();
    for (const item of this.disposables) item.dispose();
  }

  private colors(): Record<string, THREE.IUniform> {
    const { dormant, cyan, gold } = REMEMBERED_PATH.frame;
    return {
      uTime: this.time,
      uSolved: this.solved,
      uDormant: { value: new THREE.Color(dormant) },
      uCyan: { value: new THREE.Color(cyan) },
      uGold: { value: new THREE.Color(gold) },
    };
  }

  private addPlane(
    width: number,
    length: number,
    material: THREE.ShaderMaterial,
    lift: number,
  ): THREE.Mesh {
    const geometry = new THREE.PlaneGeometry(width, length);
    geometry.rotateX(-Math.PI / 2);
    this.disposables.push(geometry, material);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = lift;
    this.group.add(mesh);
    return mesh;
  }

  private addUnderlay(width: number, length: number): void {
    const material = new THREE.ShaderMaterial({
      uniforms: {
        ...this.colors(),
        uCells: { value: new THREE.Vector2(this.grid.cols, this.grid.rows) },
        uSeam: { value: REMEMBERED_PATH.grid.gap / this.grid.pitch },
      },
      vertexShader: planeVertex,
      fragmentShader: underlayFragment,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const seams = this.addPlane(width, length, material, 0.03);
    seams.renderOrder = SHRINE_RENDER_ORDER.gridSeams;
  }

  private addAura(width: number, length: number): void {
    const margin = REMEMBERED_PATH.frame.auraMargin;
    const material = new THREE.ShaderMaterial({
      uniforms: {
        ...this.colors(),
        uHalf: { value: new THREE.Vector2(width / 2, length / 2) },
        uMargin: { value: margin },
      },
      vertexShader: planeVertex,
      fragmentShader: auraFragment,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const aura = this.addPlane(
      width + margin * 2 + 2,
      length + margin * 2 + 2,
      material,
      0.025,
    );
    aura.renderOrder = SHRINE_RENDER_ORDER.particles;
  }

  private addMotes(width: number, length: number): void {
    const { moteCount, moteSpread, moteScale } = REMEMBERED_PATH.frame;
    const motes = new Float32Array(moteCount * 4);
    const sparks = new Float32Array(moteCount * 2);
    for (let i = 0; i < moteCount; i++) {
      motes.set(
        [
          (Math.random() * 2 - 1) * (width / 2 + moteSpread),
          (Math.random() * 2 - 1) * (length / 2 + moteSpread),
          Math.random(),
          0.5 + Math.random() * 0.9,
        ],
        i * 4,
      );
      sparks.set(
        [0.5 + Math.random() * 1.1, Math.random() * Math.PI * 2],
        i * 2,
      );
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(moteCount * 3), 3),
    );
    geometry.setAttribute('aMote', new THREE.BufferAttribute(motes, 4));
    geometry.setAttribute('aSpark', new THREE.BufferAttribute(sparks, 2));
    const material = new THREE.ShaderMaterial({
      uniforms: { ...this.colors(), uScale: { value: moteScale } },
      vertexShader: motesVertex,
      fragmentShader: motesFragment,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(geometry, material);
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = SHRINE_RENDER_ORDER.gridMotes;
    this.group.add(points);
  }

  private createLamps(lamp: THREE.BufferGeometry): THREE.InstancedMesh {
    const { lampOffset } = REMEMBERED_PATH.frame;
    const geometry = lamp.clone();
    const material = new THREE.MeshBasicMaterial({ toneMapped: false });
    this.disposables.push(geometry, material);
    const lamps = new THREE.InstancedMesh(
      geometry,
      material,
      this.grid.rows * 2,
    );
    const matrix = new THREE.Matrix4();
    const point = new THREE.Vector3();
    const side = (this.grid.cols * this.grid.pitch) / 2 + lampOffset;
    for (let row = 0; row < this.grid.rows; row++) {
      this.grid.tileCentre(0, row, point);
      const z = point.z - this.grid.centre.z;
      lamps.setMatrixAt(row * 2, matrix.makeTranslation(-side, 0.42, z));
      lamps.setMatrixAt(row * 2 + 1, matrix.makeTranslation(side, 0.42, z));
    }
    lamps.instanceMatrix.needsUpdate = true;
    lamps.frustumCulled = false;
    return lamps;
  }

  private paintLamps(reached: number, isGold: boolean): void {
    const { off, on, gold } = this.lampColors;
    const lit = isGold ? gold : on;
    for (let row = 0; row < this.grid.rows; row++) {
      const color = row < reached ? lit : off;
      this.lamps.setColorAt(row * 2, color);
      this.lamps.setColorAt(row * 2 + 1, color);
    }
    if (this.lamps.instanceColor) this.lamps.instanceColor.needsUpdate = true;
  }
}
