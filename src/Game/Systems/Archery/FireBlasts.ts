import * as THREE from 'three';
import fireballFragmentShader from '../../../Shaders/Archery/fireball.frag';
import fireballVertexShader from '../../../Shaders/Archery/fireball.vert';
import fireballGlowFragmentShader from '../../../Shaders/Archery/fireballGlow.frag';
import fireballGlowVertexShader from '../../../Shaders/Archery/fireballGlow.vert';
import groundBurstFragmentShader from '../../../Shaders/Archery/groundBurst.frag';
import ringVertexShader from '../../../Shaders/Archery/ring.vert';

interface Blast {
  readonly fireball: THREE.Mesh<
    THREE.IcosahedronGeometry,
    THREE.ShaderMaterial
  >;
  readonly glow: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  readonly burst: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  active: boolean;
  elapsed: number; // s
  size: number; // m
  duration: number; // s of the fireball
  hasBurst: boolean; // ground burst under it, off for blasts in the air
}

export default class FireBlasts {
  private static readonly FIREBALL_SIZE = 0.55; // m
  private static readonly FIREBALL_DURATION = 0.5; // s
  private static readonly FIREBALL_START = 0.3; // of full size at birth
  private static readonly GLOW_OPACITY = 0.5;
  private static readonly GLOW_SIZE = 1.7; // of fireball size at birth
  private static readonly GLOW_GROWTH = 0.9; // of fireball size added as it swells
  private static readonly BURST_SIZE = 1.1; // m
  private static readonly BURST_DURATION = 0.6; // s
  private static readonly BURST_LIFT = 0.11; // m off the surface
  private static readonly FIREBALL_DETAIL = 4;
  private static readonly PLANE_NORMAL = new THREE.Vector3(0, 0, 1);
  private static readonly UP = new THREE.Vector3(0, 1, 0);

  private readonly root: THREE.Object3D;
  private readonly sphere: THREE.IcosahedronGeometry;
  private readonly quad: THREE.PlaneGeometry;
  private readonly blasts: Blast[];

  public constructor(root: THREE.Object3D, count: number) {
    this.root = root;
    this.sphere = new THREE.IcosahedronGeometry(
      0.5,
      FireBlasts.FIREBALL_DETAIL,
    );
    this.quad = new THREE.PlaneGeometry(1, 1);
    this.blasts = [];
    for (let i = 0; i < count; i++) this.blasts.push(this.createBlast());
  }

  public spawn(point: THREE.Vector3, normal: THREE.Vector3): void {
    const blast = this.start(
      point,
      normal,
      FireBlasts.FIREBALL_SIZE,
      FireBlasts.FIREBALL_DURATION,
    );
    const { burst } = blast;
    blast.hasBurst = true;
    burst.position.copy(point).addScaledVector(normal, FireBlasts.BURST_LIFT);
    burst.quaternion.setFromUnitVectors(FireBlasts.PLANE_NORMAL, normal);
    burst.scale.setScalar(FireBlasts.BURST_SIZE);
    FireBlasts.set(burst, 'uSeed', Math.random());
    FireBlasts.set(burst, 'uProgress', 0);
    burst.visible = true;
    this.animate(blast);
  }

  public spawnInAir(
    point: THREE.Vector3,
    size: number,
    duration: number,
  ): void {
    const blast = this.start(point, FireBlasts.UP, size, duration);
    blast.hasBurst = false;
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
      blast.fireball.material.dispose();
      blast.glow.material.dispose();
      blast.burst.material.dispose();
      blast.fireball.removeFromParent();
      blast.burst.removeFromParent();
    }
    this.sphere.dispose();
    this.quad.dispose();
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

    const { fireball, glow } = blast;
    fireball.position.copy(point);
    fireball.rotation.set(0, Math.random() * Math.PI * 2, 0);
    FireBlasts.set(fireball, 'uSeed', Math.random());
    FireBlasts.set(fireball, 'uProgress', 0);
    fireball.visible = true;

    (glow.material.uniforms.uPlanePosition?.value as THREE.Vector3).copy(point);
    (glow.material.uniforms.uPlaneNormal?.value as THREE.Vector3)
      .copy(normal)
      .normalize();
    glow.visible = true;
    return blast;
  }

  private animate(blast: Blast): void {
    const fireProgress = blast.elapsed / blast.duration;
    const burstProgress = blast.hasBurst
      ? blast.elapsed / FireBlasts.BURST_DURATION
      : 1;
    if (fireProgress >= 1) {
      blast.fireball.visible = false;
      blast.glow.visible = false;
    } else {
      const eased = 1 - (1 - fireProgress) ** 3;
      const size =
        blast.size *
        (FireBlasts.FIREBALL_START + (1 - FireBlasts.FIREBALL_START) * eased);
      FireBlasts.set(blast.fireball, 'uProgress', fireProgress);
      FireBlasts.set(blast.fireball, 'uScale', size);
      FireBlasts.set(
        blast.glow,
        'uOpacity',
        FireBlasts.GLOW_OPACITY * (1 - fireProgress),
      );
      FireBlasts.set(
        blast.glow,
        'uSize',
        blast.size * (FireBlasts.GLOW_SIZE + FireBlasts.GLOW_GROWTH * eased),
      );
    }
    if (burstProgress >= 1) blast.burst.visible = false;
    else FireBlasts.set(blast.burst, 'uProgress', burstProgress);
    if (fireProgress >= 1 && burstProgress >= 1) this.hide(blast);
  }

  private hide(blast: Blast): void {
    blast.active = false;
    blast.fireball.visible = false;
    blast.glow.visible = false;
    blast.burst.visible = false;
  }

  private createBlast(): Blast {
    const fireball = new THREE.Mesh(
      this.sphere,
      new THREE.ShaderMaterial({
        uniforms: {
          uProgress: { value: 1 },
          uScale: { value: 1 },
          uSeed: { value: 0 },
        },
        vertexShader: fireballVertexShader,
        fragmentShader: fireballFragmentShader,
        transparent: true,
        depthWrite: true,
      }),
    );
    fireball.visible = false;
    fireball.frustumCulled = false;
    fireball.renderOrder = 999;
    this.root.add(fireball);

    const glow = new THREE.Mesh(
      this.quad,
      new THREE.ShaderMaterial({
        uniforms: {
          uOpacity: { value: 0 },
          uSize: { value: 1 },
          uPlanePosition: { value: new THREE.Vector3() },
          uPlaneNormal: { value: new THREE.Vector3(0, 1, 0) },
        },
        vertexShader: fireballGlowVertexShader,
        fragmentShader: fireballGlowFragmentShader,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    glow.visible = false;
    glow.frustumCulled = false;
    glow.renderOrder = 998;
    fireball.add(glow);

    const burst = new THREE.Mesh(
      this.quad,
      new THREE.ShaderMaterial({
        uniforms: { uProgress: { value: 1 }, uSeed: { value: 0 } },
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
      fireball,
      glow,
      burst,
      active: false,
      elapsed: 0,
      size: FireBlasts.FIREBALL_SIZE,
      duration: FireBlasts.FIREBALL_DURATION,
      hasBurst: true,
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
