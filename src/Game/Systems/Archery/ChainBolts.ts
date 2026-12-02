import * as THREE from 'three';
import boltFragmentShader from '../../../Shaders/Archery/bolt.frag';
import boltVertexShader from '../../../Shaders/Archery/bolt.vert';

interface Bolt {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  readonly positions: Float32Array;
  readonly tangents: Float32Array;
  readonly start: THREE.Vector3;
  readonly end: THREE.Vector3;
  active: boolean;
  elapsed: number; // s
  duration: number; // s
  rejag: number; // s until the arc is redrawn
}

export default class ChainBolts {
  private static readonly SEGMENTS = 10;
  private static readonly STRANDS = 2; // a bright main strand and a thinner, wilder one
  private static readonly REJAG_TIME = 0.045; // s between redraws of a live arc
  private static readonly MAX_AMPLITUDE = 0.5; // m sideways at the arc's middle
  private static readonly AMPLITUDE_SHARE = 0.1; // of the arc length
  private static readonly WILD_AMPLITUDE = 2.1; // second strand, times the main one
  private static readonly WILD_WIDTH = 0.5; // second strand, of the main width

  private readonly root: THREE.Object3D;
  private readonly bolts: Bolt[];
  private readonly sides: Float32Array;
  private readonly index: number[];
  private readonly points: Float32Array;
  private readonly direction: THREE.Vector3;
  private readonly across: THREE.Vector3;
  private readonly other: THREE.Vector3;

  public constructor(root: THREE.Object3D, count: number, color: number) {
    this.root = root;
    const pointCount = (ChainBolts.SEGMENTS + 1) * ChainBolts.STRANDS;
    this.sides = new Float32Array(pointCount * 4);
    this.index = [];
    this.points = new Float32Array((ChainBolts.SEGMENTS + 1) * 3);
    this.direction = new THREE.Vector3();
    this.across = new THREE.Vector3();
    this.other = new THREE.Vector3();
    this.setLayout();
    this.bolts = [];
    for (let i = 0; i < count; i++) this.bolts.push(this.createBolt(color));
  }

  public spawn(
    start: THREE.Vector3,
    end: THREE.Vector3,
    duration: number,
    width: number,
  ): void {
    let bolt = this.bolts.find((candidate) => !candidate.active);
    bolt ??= this.bolts.reduce((most, candidate) =>
      most.elapsed / most.duration > candidate.elapsed / candidate.duration
        ? most
        : candidate,
    );
    bolt.active = true;
    bolt.elapsed = 0;
    bolt.duration = duration;
    bolt.rejag = ChainBolts.REJAG_TIME;
    bolt.start.copy(start);
    bolt.end.copy(end);
    ChainBolts.set(bolt, 'uProgress', 0);
    ChainBolts.set(bolt, 'uWidth', width);
    this.jag(bolt);
    bolt.mesh.visible = true;
  }

  public clear(): void {
    for (const bolt of this.bolts) {
      bolt.active = false;
      bolt.mesh.visible = false;
    }
  }

  public update(delta: number): void {
    for (const bolt of this.bolts) {
      if (!bolt.active) continue;
      bolt.elapsed += delta;
      const progress = bolt.elapsed / bolt.duration;
      if (progress >= 1) {
        bolt.active = false;
        bolt.mesh.visible = false;
        continue;
      }
      ChainBolts.set(bolt, 'uProgress', progress);
      bolt.rejag -= delta;
      if (bolt.rejag <= 0) {
        bolt.rejag = ChainBolts.REJAG_TIME;
        this.jag(bolt);
      }
    }
  }

  public destroy(): void {
    for (const bolt of this.bolts) {
      bolt.mesh.geometry.dispose();
      bolt.mesh.material.dispose();
      bolt.mesh.removeFromParent();
    }
  }

  private setLayout(): void {
    const segments = ChainBolts.SEGMENTS;
    for (let strand = 0; strand < ChainBolts.STRANDS; strand++) {
      const width = strand === 0 ? 1 : ChainBolts.WILD_WIDTH;
      for (let k = 0; k <= segments; k++) {
        const point = strand * (segments + 1) + k;
        this.sides.set([-1, width, 1, width], point * 4);
        if (k === segments) continue;
        const a = point * 2;
        this.index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }

  private createBolt(color: number): Bolt {
    const vertexCount = (ChainBolts.SEGMENTS + 1) * ChainBolts.STRANDS * 2;
    const positions = new Float32Array(vertexCount * 3);
    const tangents = new Float32Array(vertexCount * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aTangent', new THREE.BufferAttribute(tangents, 3));
    geometry.setAttribute('aSide', new THREE.BufferAttribute(this.sides, 2));
    geometry.setIndex(this.index);
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        uniforms: {
          uProgress: { value: 1 },
          uWidth: { value: 0.08 },
          uColor: { value: new THREE.Color(color) },
        },
        vertexShader: boltVertexShader,
        fragmentShader: boltFragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 998;
    this.root.add(mesh);
    return {
      mesh,
      positions,
      tangents,
      start: new THREE.Vector3(),
      end: new THREE.Vector3(),
      active: false,
      elapsed: 0,
      duration: 1,
      rejag: 0,
    };
  }

  private jag(bolt: Bolt): void {
    const segments = ChainBolts.SEGMENTS;
    const { start, end, positions, tangents } = bolt;
    const direction = this.direction.copy(end).sub(start);
    const length = direction.length() || 1e-3;
    direction.divideScalar(length);
    const across = this.across.set(0, 1, 0);
    if (Math.abs(direction.y) > 0.9) across.set(1, 0, 0);
    across.cross(direction).normalize();
    const other = this.other.copy(direction).cross(across);
    const points = this.points;
    for (let strand = 0; strand < ChainBolts.STRANDS; strand++) {
      const amplitude =
        Math.min(
          ChainBolts.MAX_AMPLITUDE,
          length * ChainBolts.AMPLITUDE_SHARE,
        ) * (strand === 0 ? 1 : ChainBolts.WILD_AMPLITUDE);
      for (let k = 0; k <= segments; k++) {
        const share = k / segments;
        const envelope = Math.sin(Math.PI * share);
        const offsetA = (Math.random() * 2 - 1) * amplitude * envelope;
        const offsetB = (Math.random() * 2 - 1) * amplitude * envelope;
        points[k * 3] =
          start.x +
          (end.x - start.x) * share +
          across.x * offsetA +
          other.x * offsetB;
        points[k * 3 + 1] =
          start.y +
          (end.y - start.y) * share +
          across.y * offsetA +
          other.y * offsetB;
        points[k * 3 + 2] =
          start.z +
          (end.z - start.z) * share +
          across.z * offsetA +
          other.z * offsetB;
      }
      for (let k = 0; k <= segments; k++) {
        const before = Math.max(0, k - 1) * 3;
        const after = Math.min(segments, k + 1) * 3;
        const offset = (strand * (segments + 1) + k) * 6;
        for (let corner = 0; corner < 6; corner += 3) {
          for (let axis = 0; axis < 3; axis++) {
            positions[offset + corner + axis] = points[k * 3 + axis] ?? 0;
            tangents[offset + corner + axis] =
              (points[after + axis] ?? 0) - (points[before + axis] ?? 0);
          }
        }
      }
    }
    const attributes = bolt.mesh.geometry.attributes;
    if (attributes.position) attributes.position.needsUpdate = true;
    if (attributes.aTangent) attributes.aTangent.needsUpdate = true;
  }

  private static set(bolt: Bolt, name: string, value: number): void {
    const uniform = bolt.mesh.material.uniforms[name];
    if (uniform) uniform.value = value;
  }
}
