import * as THREE from 'three';
import blastFragmentShader from '../../../Shaders/Archery/blast.frag';
import blastVertexShader from '../../../Shaders/Archery/blast.vert';
import blastGlowFragmentShader from '../../../Shaders/Archery/blastGlow.frag';
import blastGlowVertexShader from '../../../Shaders/Archery/blastGlow.vert';
import groundBurstFragmentShader from '../../../Shaders/Archery/groundBurst.frag';
import ringVertexShader from '../../../Shaders/Archery/ring.vert';
import type { BlastStyle } from '../../../Types/archery';
import { seededRandom } from '../../Utils/random';

interface Blast {
  readonly lumps: THREE.Mesh<
    THREE.InstancedBufferGeometry,
    THREE.ShaderMaterial
  >;
  readonly glow: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  readonly burst: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  active: boolean;
  elapsed: number;
  size: number;
  duration: number;
  hasBurst: boolean; // ground burst under it, off for blasts in the air
}

export default class ElementBlasts {
  private static readonly BLAST_SIZE = 0.85;
  private static readonly BLAST_DURATION = 0.95;
  private static readonly GLOW_OPACITY = 0.7;
  private static readonly GLOW_SIZE = 2.6;
  private static readonly GLOW_GROWTH = 0.9;
  private static readonly BURST_SIZE = 2;
  private static readonly BURST_DURATION = 0.6;
  private static readonly BURST_LIFT = 0.11;
  private static readonly LUMPS = 17;
  private static readonly SPIKES = 5; // the last lumps, low and pointed
  private static readonly LUMP_DETAIL = 4;
  private static readonly GLOW_SPLITS = 12;
  private static readonly TURN = Math.PI * (3 - Math.sqrt(5)); // turn between lumps, spreads them evenly
  private static readonly PLANE_NORMAL = new THREE.Vector3(0, 0, 1);
  private static readonly UP = new THREE.Vector3(0, 1, 0);

  private readonly root: THREE.Object3D;
  private readonly geometry: THREE.InstancedBufferGeometry;
  private readonly style: BlastStyle;
  private readonly quad: THREE.PlaneGeometry;
  private readonly glowQuad: THREE.PlaneGeometry; // split up so its depth can bend along the ground
  private readonly spin: THREE.Quaternion;
  private readonly blasts: Blast[];

  public constructor(root: THREE.Object3D, count: number, style: BlastStyle) {
    this.root = root;
    this.geometry = ElementBlasts.createGeometry();
    this.style = style;
    this.quad = new THREE.PlaneGeometry(1, 1);
    this.glowQuad = new THREE.PlaneGeometry(
      1,
      1,
      ElementBlasts.GLOW_SPLITS,
      ElementBlasts.GLOW_SPLITS,
    );
    this.spin = new THREE.Quaternion();
    this.blasts = [];
    for (let i = 0; i < count; i++) this.blasts.push(this.createBlast());
  }

  public spawn(
    point: THREE.Vector3,
    normal: THREE.Vector3,
    size = ElementBlasts.BLAST_SIZE,
    duration = ElementBlasts.BLAST_DURATION,
  ): void {
    const blast = this.start(point, normal, size, duration);
    const { burst } = blast;
    blast.hasBurst = true;
    ElementBlasts.set(blast.lumps, 'uGrounded', 1);
    burst.position
      .copy(point)
      .addScaledVector(normal, ElementBlasts.BURST_LIFT);
    burst.quaternion.setFromUnitVectors(ElementBlasts.PLANE_NORMAL, normal);
    burst.scale.setScalar(ElementBlasts.BURST_SIZE);
    ElementBlasts.set(burst, 'uSeed', Math.random());
    ElementBlasts.set(burst, 'uProgress', 0);
    burst.visible = true;
    this.animate(blast);
  }

  public spawnInAir(
    point: THREE.Vector3,
    size: number,
    duration: number,
  ): void {
    const blast = this.start(point, ElementBlasts.UP, size, duration);
    blast.hasBurst = false;
    ElementBlasts.set(blast.lumps, 'uGrounded', 0);
    blast.burst.visible = false;
    this.animate(blast);
  }

  public clear(): void {
    for (const blast of this.blasts) this.hide(blast);
  }

  public update(delta: number): void {
    for (const blast of this.blasts) {
      if (!blast.active) continue;
      blast.elapsed += delta;
      this.animate(blast);
    }
  }

  public destroy(): void {
    for (const blast of this.blasts) {
      blast.lumps.material.dispose();
      blast.glow.material.dispose();
      blast.burst.material.dispose();
      blast.lumps.removeFromParent();
      blast.burst.removeFromParent();
    }
    this.geometry.dispose();
    this.quad.dispose();
    this.glowQuad.dispose();
  }

  private start(
    point: THREE.Vector3,
    normal: THREE.Vector3,
    size: number,
    duration: number,
  ): Blast {
    let blast = this.blasts.find((candidate) => !candidate.active);
    blast ??= this.blasts.reduce((oldest, candidate) =>
      candidate.elapsed > oldest.elapsed ? candidate : oldest,
    );
    blast.active = true;
    blast.elapsed = 0;
    blast.size = size;
    blast.duration = duration;

    const { lumps, glow } = blast;
    lumps.position.copy(point);
    lumps.quaternion
      .setFromUnitVectors(ElementBlasts.UP, normal)
      .multiply(
        this.spin.setFromAxisAngle(
          ElementBlasts.UP,
          Math.random() * Math.PI * 2,
        ),
      );
    ElementBlasts.set(lumps, 'uSeed', Math.random());
    ElementBlasts.set(lumps, 'uProgress', 0);
    lumps.visible = true;

    (glow.material.uniforms.uPlanePosition?.value as THREE.Vector3).copy(point);
    (glow.material.uniforms.uPlaneNormal?.value as THREE.Vector3)
      .copy(normal)
      .normalize();
    glow.visible = true;
    return blast;
  }

  private animate(blast: Blast): void {
    const progress = blast.elapsed / blast.duration;
    const burstProgress = blast.hasBurst
      ? blast.elapsed / ElementBlasts.BURST_DURATION
      : 1;
    if (progress >= 1) {
      blast.lumps.visible = false;
      blast.glow.visible = false;
    } else {
      const eased = 1 - (1 - progress) ** 3;
      ElementBlasts.set(blast.lumps, 'uProgress', progress);
      ElementBlasts.set(blast.lumps, 'uScale', blast.size);
      ElementBlasts.set(
        blast.glow,
        'uOpacity',
        ElementBlasts.GLOW_OPACITY * (1 - progress),
      );
      ElementBlasts.set(
        blast.glow,
        'uSize',
        blast.size *
          (ElementBlasts.GLOW_SIZE + ElementBlasts.GLOW_GROWTH * eased),
      );
    }
    if (burstProgress >= 1) blast.burst.visible = false;
    else ElementBlasts.set(blast.burst, 'uProgress', burstProgress);
    if (progress >= 1 && burstProgress >= 1) this.hide(blast);
  }

  private hide(blast: Blast): void {
    blast.active = false;
    blast.lumps.visible = false;
    blast.glow.visible = false;
    blast.burst.visible = false;
  }

  private createBlast(): Blast {
    const colors = ElementBlasts.colorUniforms(this.style);
    const lumps = new THREE.Mesh(
      this.geometry,
      new THREE.ShaderMaterial({
        uniforms: {
          uProgress: { value: 1 },
          uScale: { value: 1 },
          uSeed: { value: 0 },
          uGrounded: { value: 0 },
          uEndGrowth: { value: this.style.endGrowth },
          uCooling: { value: this.style.cooling },
          ...colors,
        },
        vertexShader: blastVertexShader,
        fragmentShader: blastFragmentShader,
      }),
    );
    lumps.visible = false;
    lumps.frustumCulled = false;
    this.root.add(lumps);

    const glow = new THREE.Mesh(
      this.glowQuad,
      new THREE.ShaderMaterial({
        uniforms: {
          uOpacity: { value: 0 },
          uBody: { value: new THREE.Color(this.style.glow) },
          uSize: { value: 1 },
          uPlanePosition: { value: new THREE.Vector3() },
          uPlaneNormal: { value: new THREE.Vector3(0, 1, 0) },
        },
        vertexShader: blastGlowVertexShader,
        fragmentShader: blastGlowFragmentShader,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    glow.visible = false;
    glow.frustumCulled = false;
    glow.renderOrder = 998;
    lumps.add(glow);

    const burst = new THREE.Mesh(
      this.quad,
      new THREE.ShaderMaterial({
        uniforms: {
          uProgress: { value: 1 },
          uSeed: { value: 0 },
          uBody: colors.uBody,
          uHot: colors.uHot,
          uCore: colors.uCore,
        },
        vertexShader: ringVertexShader,
        fragmentShader: groundBurstFragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    burst.visible = false;
    burst.renderOrder = 997;
    this.root.add(burst);

    return {
      lumps,
      glow,
      burst,
      active: false,
      elapsed: 0,
      size: ElementBlasts.BLAST_SIZE,
      duration: ElementBlasts.BLAST_DURATION,
      hasBurst: true,
    };
  }

  private static createGeometry(): THREE.InstancedBufferGeometry {
    const lumps = ElementBlasts.LUMPS;
    const ball = new THREE.IcosahedronGeometry(1, ElementBlasts.LUMP_DETAIL);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', ball.getAttribute('position'));
    const offsets = new Float32Array(lumps * 3);
    const shapes = new Float32Array(lumps * 4);
    const round = lumps - ElementBlasts.SPIKES;
    const random = seededRandom(7);
    for (let i = 0; i < lumps; i++) {
      const isSpike = i >= round;
      const angle = i * ElementBlasts.TURN;
      const height = isSpike ? 0.08 + random() * 0.3 : (i + 0.5) / round;
      const reach = isSpike ? 0.62 : 0.5 + random() * 0.14;
      const flat = Math.sqrt(1 - height * height) * reach;
      offsets.set(
        [Math.cos(angle) * flat, height * reach, Math.sin(angle) * flat],
        i * 3,
      );
      shapes.set(
        [
          isSpike ? 0.2 + random() * 0.08 : 0.26 + random() * 0.17,
          random() * 0.12,
          random(),
          isSpike ? 1 : 0,
        ],
        i * 4,
      );
    }
    geometry.setAttribute(
      'aOffset',
      new THREE.InstancedBufferAttribute(offsets, 3),
    );
    geometry.setAttribute(
      'aLump',
      new THREE.InstancedBufferAttribute(shapes, 4),
    );
    geometry.instanceCount = lumps;
    return geometry;
  }

  private static colorUniforms(
    style: BlastStyle,
  ): Record<'uCrust' | 'uDeep' | 'uBody' | 'uHot' | 'uCore', THREE.IUniform> {
    return {
      uCrust: { value: new THREE.Color(style.crust) },
      uDeep: { value: new THREE.Color(style.deep) },
      uBody: { value: new THREE.Color(style.body) },
      uHot: { value: new THREE.Color(style.hot) },
      uCore: { value: new THREE.Color(style.core) },
    };
  }

  private static set(
    mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>,
    name: string,
    value: number,
  ): void {
    const uniform = mesh.material.uniforms[name];
    if (uniform) uniform.value = value;
  }
}
