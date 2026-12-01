import * as THREE from 'three';
import crackFragmentShader from '../../../Shaders/Archery/crack.frag';
import crackVertexShader from '../../../Shaders/Archery/crack.vert';

interface Crack {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  readonly positions: Float32Array;
  readonly ratios: Float32Array;
  readonly sides: Float32Array;
  readonly alphas: Float32Array;
  readonly fades: Float32Array;
  readonly distances: Float32Array;
  quads: number;
  active: boolean;
  elapsed: number; // s
}

export default class ImpactCracks {
  private static readonly RAYS_MIN = 7;
  private static readonly RAYS_RANGE = 3;
  private static readonly ANGLE_JITTER = 0.7; // rad
  private static readonly LENGTH_MIN = 0.18; // m
  private static readonly LENGTH_RANGE = 0.3; // m
  private static readonly ROUGH_MIN = 0.6; // rad of turn per step
  private static readonly ROUGH_RANGE = 0.35;
  private static readonly START_MIN = 0.03; // m, rays start off-centre so the middle stays a clean flash
  private static readonly START_RANGE = 0.07; // m
  private static readonly STEPS_MIN = 4;
  private static readonly STEPS_RANGE = 4;
  private static readonly FORK_DEPTH = 2;
  private static readonly FORK_CHANCE = 0.72;
  private static readonly GLOW_WIDTH = 0.005; // m, half-width
  private static readonly CORE_WIDTH = 0.016; // m, half-width
  private static readonly GLOW_ALPHA = 0.55;
  private static readonly CORE_FADE = 0.6; // core fades at this share of the fade time
  private static readonly LIFT = 0.09; // m off the surface
  private static readonly REVEAL_TIME = 0.14; // s
  private static readonly FADE_TIME = 1.6; // s
  private static readonly LINGER = 0.2; // s after the fade before the slot frees
  private static readonly MAX_POINTS =
    ImpactCracks.STEPS_MIN + ImpactCracks.STEPS_RANGE;
  private static readonly MAX_QUADS =
    (ImpactCracks.RAYS_MIN + ImpactCracks.RAYS_RANGE) *
    (ImpactCracks.FORK_DEPTH + 1) *
    2 *
    (ImpactCracks.MAX_POINTS - 1);
  private static readonly NEAR = [
    [0.94, 1, 1],
    [0.3, 0.68, 0.95],
    [0.1, 0.35, 0.85],
  ] as const;
  private static readonly FAR = [
    [0.74, 0.99, 1],
    [0.18, 0.56, 0.88],
    [0.05, 0.22, 0.75],
  ] as const;
  private static readonly DISTANCE_SCALE = 0.4; // m where the far palette is reached

  private readonly root: THREE.Object3D;
  private readonly index: THREE.BufferAttribute;
  private readonly cracks: Crack[];
  private readonly branchPoints: Float32Array[]; // u, v pairs, one array per fork depth
  private readonly normal: THREE.Vector3;
  private readonly tangent: THREE.Vector3;
  private readonly bitangent: THREE.Vector3;
  private readonly origin: THREE.Vector3;

  public constructor(root: THREE.Object3D, count: number) {
    this.root = root;
    this.index = ImpactCracks.createIndex();
    this.cracks = [];
    this.branchPoints = [];
    for (let depth = 0; depth <= ImpactCracks.FORK_DEPTH; depth++) {
      this.branchPoints.push(
        new Float32Array((ImpactCracks.MAX_POINTS + 1) * 2),
      );
    }
    this.normal = new THREE.Vector3();
    this.tangent = new THREE.Vector3();
    this.bitangent = new THREE.Vector3();
    this.origin = new THREE.Vector3();
    for (let i = 0; i < count; i++) this.cracks.push(this.createCrack());
  }

  public spawn(point: THREE.Vector3, normal: THREE.Vector3): void {
    let crack = this.cracks.find((candidate) => !candidate.active);
    crack ??= this.cracks.reduce((oldest, candidate) =>
      candidate.elapsed > oldest.elapsed ? candidate : oldest,
    );
    this.setFrame(point, normal);
    crack.quads = 0;
    const rays =
      ImpactCracks.RAYS_MIN +
      Math.floor(Math.random() * ImpactCracks.RAYS_RANGE);
    for (let ray = 0; ray < rays; ray++) {
      const angle =
        (ray / rays) * Math.PI * 2 +
        (Math.random() - 0.5) * ImpactCracks.ANGLE_JITTER;
      const start =
        ImpactCracks.START_MIN + Math.random() * ImpactCracks.START_RANGE;
      this.branch(
        crack,
        Math.cos(angle) * start,
        Math.sin(angle) * start,
        angle,
        ImpactCracks.LENGTH_MIN + Math.random() * ImpactCracks.LENGTH_RANGE,
        0,
        ImpactCracks.ROUGH_MIN + Math.random() * ImpactCracks.ROUGH_RANGE,
      );
    }
    const { geometry } = crack.mesh;
    for (const attribute of Object.values(geometry.attributes)) {
      attribute.needsUpdate = true;
    }
    geometry.setDrawRange(0, crack.quads * 6);
    geometry.computeBoundingSphere();
    crack.active = true;
    crack.elapsed = 0;
    crack.mesh.visible = true;
    this.setTime(crack);
  }

  public clear(): void {
    for (const crack of this.cracks) {
      crack.active = false;
      crack.mesh.visible = false;
    }
  }

  public update(delta: number): void {
    const end =
      ImpactCracks.REVEAL_TIME + ImpactCracks.FADE_TIME + ImpactCracks.LINGER;
    for (const crack of this.cracks) {
      if (!crack.active) continue;
      crack.elapsed += delta;
      if (crack.elapsed >= end) {
        crack.active = false;
        crack.mesh.visible = false;
        continue;
      }
      this.setTime(crack);
    }
  }

  public destroy(): void {
    for (const crack of this.cracks) {
      crack.mesh.removeFromParent();
      crack.mesh.geometry.dispose();
      crack.mesh.material.dispose();
    }
  }

  private setTime(crack: Crack): void {
    const uniform = crack.mesh.material.uniforms.uTime;
    if (uniform) uniform.value = crack.elapsed;
  }

  private setFrame(point: THREE.Vector3, normal: THREE.Vector3): void {
    const surface = this.normal.copy(normal).normalize();
    this.bitangent.set(
      Math.abs(surface.y) < 0.9 ? 0 : 1,
      Math.abs(surface.y) < 0.9 ? 1 : 0,
      0,
    );
    this.tangent.crossVectors(surface, this.bitangent).normalize();
    this.bitangent.crossVectors(surface, this.tangent).normalize();
    this.origin.copy(point).addScaledVector(surface, ImpactCracks.LIFT);
  }

  private branch(
    crack: Crack,
    startU: number,
    startV: number,
    startAngle: number,
    length: number,
    depth: number,
    roughness: number,
  ): void {
    const points = this.branchPoints[depth];
    if (!points) return;
    const steps =
      ImpactCracks.STEPS_MIN +
      Math.floor(Math.random() * ImpactCracks.STEPS_RANGE);
    let angle = startAngle;
    let u = startU;
    let v = startV;
    points[0] = u;
    points[1] = v;
    for (let step = 1; step <= steps; step++) {
      angle += (Math.random() - 0.5) * roughness;
      const stride = (length / steps) * (0.6 + Math.random() * 0.8);
      u += Math.cos(angle) * stride;
      v += Math.sin(angle) * stride;
      points[step * 2] = u;
      points[step * 2 + 1] = v;
    }
    this.ribbon(
      crack,
      points,
      steps,
      ImpactCracks.GLOW_WIDTH,
      ImpactCracks.GLOW_ALPHA,
      1,
    );
    this.ribbon(
      crack,
      points,
      steps,
      ImpactCracks.CORE_WIDTH,
      1,
      ImpactCracks.CORE_FADE,
    );

    if (
      depth >= ImpactCracks.FORK_DEPTH ||
      Math.random() >= ImpactCracks.FORK_CHANCE
    ) {
      return;
    }
    const fork = 1 + Math.floor(Math.random() * (steps - 1));
    const side = Math.random() > 0.5 ? 1 : -1;
    this.branch(
      crack,
      points[fork * 2] ?? 0,
      points[fork * 2 + 1] ?? 0,
      angle + side * (0.55 + Math.random() * 0.9),
      length * (0.3 + Math.random() * 0.4),
      depth + 1,
      roughness * 0.9,
    );
  }

  private ribbon(
    crack: Crack,
    points: Float32Array,
    segments: number,
    halfWidth: number,
    alpha: number,
    fade: number,
  ): void {
    for (let segment = 0; segment < segments; segment++) {
      if (crack.quads >= ImpactCracks.MAX_QUADS) return;
      const au = points[segment * 2] ?? 0;
      const av = points[segment * 2 + 1] ?? 0;
      const bu = points[segment * 2 + 2] ?? 0;
      const bv = points[segment * 2 + 3] ?? 0;
      const length = Math.hypot(bu - au, bv - av) || 1;
      const offsetU = (-(bv - av) / length) * halfWidth;
      const offsetV = ((bu - au) / length) * halfWidth;
      const vertex = crack.quads * 4;
      this.put(crack, vertex, au - offsetU, av - offsetV);
      this.put(crack, vertex + 1, au + offsetU, av + offsetV);
      this.put(crack, vertex + 2, bu - offsetU, bv - offsetV);
      this.put(crack, vertex + 3, bu + offsetU, bv + offsetV);
      const ratioA = segment / segments;
      const ratioB = (segment + 1) / segments;
      const distanceA = Math.hypot(au, av);
      const distanceB = Math.hypot(bu, bv);
      for (let corner = 0; corner < 4; corner++) {
        const far = corner >= 2;
        crack.ratios[vertex + corner] = far ? ratioB : ratioA;
        crack.distances[vertex + corner] = far ? distanceB : distanceA;
        crack.sides[vertex + corner] = corner % 2 === 0 ? -1 : 1;
        crack.alphas[vertex + corner] = alpha;
        crack.fades[vertex + corner] = fade;
      }
      crack.quads++;
    }
  }

  private put(crack: Crack, vertex: number, u: number, v: number): void {
    const offset = vertex * 3;
    const { origin, tangent, bitangent } = this;
    crack.positions[offset] = origin.x + tangent.x * u + bitangent.x * v;
    crack.positions[offset + 1] = origin.y + tangent.y * u + bitangent.y * v;
    crack.positions[offset + 2] = origin.z + tangent.z * u + bitangent.z * v;
  }

  private createCrack(): Crack {
    const vertices = ImpactCracks.MAX_QUADS * 4;
    const positions = new Float32Array(vertices * 3);
    const ratios = new Float32Array(vertices);
    const sides = new Float32Array(vertices);
    const alphas = new Float32Array(vertices);
    const fades = new Float32Array(vertices);
    const distances = new Float32Array(vertices);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aRatio', new THREE.BufferAttribute(ratios, 1));
    geometry.setAttribute('aSide', new THREE.BufferAttribute(sides, 1));
    geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geometry.setAttribute(
      'aFadeMultiplier',
      new THREE.BufferAttribute(fades, 1),
    );
    geometry.setAttribute('aDistance', new THREE.BufferAttribute(distances, 1));
    geometry.setIndex(this.index);
    geometry.setDrawRange(0, 0);

    const [nearCore, nearMid, nearEdge] = ImpactCracks.NEAR;
    const [farCore, farMid, farEdge] = ImpactCracks.FAR;
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uRevealTime: { value: ImpactCracks.REVEAL_TIME },
          uFadeTime: { value: ImpactCracks.FADE_TIME },
          uDistanceScale: { value: ImpactCracks.DISTANCE_SCALE },
          uNearCore: { value: new THREE.Color().setRGB(...nearCore) },
          uNearMid: { value: new THREE.Color().setRGB(...nearMid) },
          uNearEdge: { value: new THREE.Color().setRGB(...nearEdge) },
          uFarCore: { value: new THREE.Color().setRGB(...farCore) },
          uFarMid: { value: new THREE.Color().setRGB(...farMid) },
          uFarEdge: { value: new THREE.Color().setRGB(...farEdge) },
        },
        vertexShader: crackVertexShader,
        fragmentShader: crackFragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    mesh.visible = false;
    mesh.renderOrder = 997;
    this.root.add(mesh);
    return {
      mesh,
      positions,
      ratios,
      sides,
      alphas,
      fades,
      distances,
      quads: 0,
      active: false,
      elapsed: 0,
    };
  }

  private static createIndex(): THREE.BufferAttribute {
    const index = new Uint16Array(ImpactCracks.MAX_QUADS * 6);
    for (let quad = 0; quad < ImpactCracks.MAX_QUADS; quad++) {
      const vertex = quad * 4;
      index.set(
        [vertex, vertex + 1, vertex + 2, vertex + 1, vertex + 3, vertex + 2],
        quad * 6,
      );
    }
    return new THREE.BufferAttribute(index, 1);
  }
}
