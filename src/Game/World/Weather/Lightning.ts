import * as THREE from 'three';
import { WEATHER } from '../../../Config/weather';
import fragmentShader from '../../../Shaders/Weather/Lightning/bolt.frag';
import vertexShader from '../../../Shaders/Weather/Lightning/bolt.vert';
import type { LightningEvents } from '../../../Types/weather';
import EventEmitter from '../../Core/EventEmitter';
import { rollRange } from '../../Utils/random';
import type HeightField from '../Terrain/HeightField';

interface Strand {
  readonly points: readonly THREE.Vector3[];
  readonly strikeOffset: number; // share of the strike time before this strand starts
  readonly thickness: number;
  readonly alpha: number;
}

interface Bolt {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;
  age: number; // s
}

export default class Lightning {
  private static readonly MID_SPLIT = { min: 0.45, range: 0.1 };
  private static readonly BRANCH_SWING = 0.65; // x share of branch length
  private static readonly BRANCH_DEPTH = 0.45; // z share of branch length
  private static readonly BRANCH_FALL = { min: 0.55, range: 0.35 };
  private static readonly BRANCH_FLOOR = { min: 0.5, range: 3 }; // m above ground
  private static readonly RENDER_ORDER = 2;

  private readonly heightField: HeightField;
  private readonly bolts: Bolt[];
  private readonly layerColors: THREE.Color[];
  private readonly direction: THREE.Vector3;

  public readonly group: THREE.Group;
  public readonly events: EventEmitter<LightningEvents>;
  public enabled: boolean;
  public untilNext: number; // s

  public constructor(heightField: HeightField) {
    this.heightField = heightField;
    this.events = new EventEmitter();
    this.bolts = [];
    this.layerColors = WEATHER.lightning.layers.map(
      (layer) => new THREE.Color(layer.color),
    );
    this.direction = new THREE.Vector3();
    this.group = new THREE.Group();
    this.enabled = false;
    this.untilNext = 0;
  }

  public get boltCount(): number {
    return this.bolts.length;
  }

  public enable(): void {
    this.enabled = true;
    this.schedule();
  }

  public disable(): void {
    this.enabled = false;
  }

  public schedule(): void {
    this.untilNext = rollRange(WEATHER.lightning.interval);
  }

  public strike(focus: THREE.Vector3, yaw: number): void {
    const settings = WEATHER.lightning;
    const distance = rollRange(settings.skyDistance);
    const angle = yaw + (Math.random() - 0.5) * settings.spread;
    const x = focus.x + Math.sin(angle) * distance;
    const z = focus.z + Math.cos(angle) * distance;
    const ground = this.heightField.getHeight(x, z);
    this.events.emit('struck', distance);
    const height = rollRange(settings.height);
    const roughness = rollRange(settings.roughness);
    const top = new THREE.Vector3(
      x + (Math.random() - 0.5) * settings.topJitter,
      ground + height,
      z + (Math.random() - 0.5) * settings.topJitter,
    );
    const main = Lightning.fractalPath(
      top,
      new THREE.Vector3(x, ground, z),
      settings.depth,
      roughness,
    );
    const strands: Strand[] = [
      {
        points: main,
        strikeOffset: 0,
        thickness: settings.skyThickness,
        alpha: 1,
      },
    ];
    const branches = Math.floor(rollRange(settings.branches));
    for (let i = 0; i < branches; i++) {
      strands.push(this.branch(main, ground, height, roughness));
    }
    const geometry = this.createGeometry(strands);
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uStrikeDuration: { value: settings.strikeDuration },
        uFadeDuration: { value: settings.fadeDuration },
        uSpread: { value: settings.spreadOut },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = Lightning.RENDER_ORDER;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.bolts.push({ mesh, material, age: 0 });
  }

  public update(focus: THREE.Vector3, yaw: number, delta: number): void {
    if (this.enabled) {
      this.untilNext -= delta;
      if (this.untilNext <= 0 && this.bolts.length === 0) {
        this.strike(focus, yaw);
        this.schedule();
      }
    }
    const { strikeDuration, fadeDuration, tail } = WEATHER.lightning;
    const life = strikeDuration + fadeDuration + tail;
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const bolt = this.bolts[i];
      if (!bolt) continue;
      bolt.age += delta;
      (bolt.material.uniforms.uTime as THREE.IUniform<number>).value = bolt.age;
      if (bolt.age > life) this.remove(i);
    }
  }

  public destroy(): void {
    while (this.bolts.length > 0) this.remove(0);
    this.group.removeFromParent();
  }

  private remove(index: number): void {
    const bolt = this.bolts[index];
    if (!bolt) return;
    bolt.mesh.removeFromParent();
    bolt.mesh.geometry.dispose();
    bolt.material.dispose();
    this.bolts.splice(index, 1);
  }

  private branch(
    main: readonly THREE.Vector3[],
    ground: number,
    height: number,
    roughness: number,
  ): Strand {
    const settings = WEATHER.lightning;
    const fork = rollRange(settings.fork);
    const forkPoint = (
      main[Math.floor(fork * (main.length - 1))] ??
      main[0] ??
      new THREE.Vector3()
    ).clone();
    const angle = Math.random() * Math.PI * 2;
    const length = (1 - fork) * height * rollRange(settings.branchLength);
    const end = forkPoint.clone();
    end.x += Math.cos(angle) * length * Lightning.BRANCH_SWING;
    end.y -= length * rollRange(Lightning.BRANCH_FALL);
    end.z += Math.sin(angle) * length * Lightning.BRANCH_DEPTH;
    end.y = Math.max(end.y, ground + rollRange(Lightning.BRANCH_FLOOR));
    return {
      points: Lightning.fractalPath(
        forkPoint,
        end,
        settings.branchDepth,
        roughness * settings.branchRoughness,
      ),
      strikeOffset: fork,
      thickness: settings.branchThickness * settings.skyThickness,
      alpha: settings.branchAlpha,
    };
  }

  private createGeometry(strands: readonly Strand[]): THREE.BufferGeometry {
    const layers = WEATHER.lightning.layers;
    let segmentCount = 0;
    for (const strand of strands) segmentCount += strand.points.length - 1;
    const vertexCount = segmentCount * layers.length * 4;
    const positions = new Float32Array(vertexCount * 3);
    const directions = new Float32Array(vertexCount * 3);
    const colors = new Float32Array(vertexCount * 3);
    const ratios = new Float32Array(vertexCount);
    const sides = new Float32Array(vertexCount);
    const offsets = new Float32Array(vertexCount);
    const thicknesses = new Float32Array(vertexCount);
    const alphas = new Float32Array(vertexCount);
    const indices = new Uint32Array((vertexCount / 4) * 6);
    let vertex = 0;
    let index = 0;
    for (const strand of strands) {
      const { points } = strand;
      const last = points.length - 1;
      layers.forEach((layer, layerIndex) => {
        const color = this.layerColors[layerIndex] ?? new THREE.Color();
        for (let i = 0; i < last; i++) {
          const from = points[i];
          const to = points[i + 1];
          if (!from || !to) continue;
          this.direction.subVectors(to, from).normalize();
          const corners = [
            [from, i / last, -0.5],
            [from, i / last, 0.5],
            [to, (i + 1) / last, -0.5],
            [to, (i + 1) / last, 0.5],
          ] as const;
          corners.forEach(([point, ratio, side], corner) => {
            const at = vertex + corner;
            point.toArray(positions, at * 3);
            this.direction.toArray(directions, at * 3);
            color.toArray(colors, at * 3);
            ratios[at] = ratio;
            sides[at] = side;
            offsets[at] = strand.strikeOffset;
            thicknesses[at] = layer.thickness * strand.thickness;
            alphas[at] = layer.alpha * strand.alpha;
          });
          indices.set(
            [
              vertex,
              vertex + 1,
              vertex + 2,
              vertex + 1,
              vertex + 3,
              vertex + 2,
            ],
            index,
          );
          vertex += 4;
          index += 6;
        }
      });
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute(
      'aDirection',
      new THREE.BufferAttribute(directions, 3),
    );
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aRatio', new THREE.BufferAttribute(ratios, 1));
    geometry.setAttribute('aSide', new THREE.BufferAttribute(sides, 1));
    geometry.setAttribute(
      'aStrikeOffset',
      new THREE.BufferAttribute(offsets, 1),
    );
    geometry.setAttribute(
      'aThickness',
      new THREE.BufferAttribute(thicknesses, 1),
    );
    geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    return geometry;
  }

  private static fractalPath(
    start: THREE.Vector3,
    end: THREE.Vector3,
    depth: number,
    roughness: number,
  ): THREE.Vector3[] {
    if (depth === 0) return [start.clone(), end.clone()];
    const middle = start.clone().lerp(end, rollRange(Lightning.MID_SPLIT));
    const length = start.distanceTo(end);
    middle.x += (Math.random() - 0.5) * length * roughness;
    middle.z += (Math.random() - 0.5) * length * roughness;
    const decay = WEATHER.lightning.roughnessDecay;
    const left = Lightning.fractalPath(
      start,
      middle,
      depth - 1,
      roughness * decay,
    );
    const right = Lightning.fractalPath(
      middle,
      end,
      depth - 1,
      roughness * decay,
    );
    left.pop();
    return left.concat(right);
  }
}
