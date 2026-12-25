import * as THREE from 'three';
import { FIRE } from '../../../Config/fire';
import fragmentShader from '../../../Shaders/Fire/flames.frag';
import vertexShader from '../../../Shaders/Fire/flames.vert';
import type { FireAir, FlameKind } from '../../../Types/fire';

export default class FlameCards {
  private static readonly ORDER = 9; // under the torch flame
  private static readonly PUFFS = 3; // in the air at once over each flame that smokes
  private static readonly KINDS = Object.keys(
    FIRE.flames.kinds,
  ) as readonly FlameKind[];
  private static readonly TIME_WRAP = 600;

  private readonly starts: Readonly<Record<FlameKind, number>>;
  private readonly counts: Record<FlameKind, number>;
  private readonly staged: Float32Array; // x, y, z, size, kind, seed, heat per card
  private readonly spots: THREE.InstancedBufferAttribute;
  private readonly looks: THREE.InstancedBufferAttribute;
  private readonly geometry: THREE.InstancedBufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly time: THREE.IUniform<number>;
  private readonly daylight: THREE.IUniform<number>;
  private readonly lean: THREE.IUniform<THREE.Vector2>;
  private readonly origin: THREE.IUniform<THREE.Vector3>;

  public readonly mesh: THREE.Mesh;

  public constructor(noise: THREE.Texture) {
    const { kinds } = FIRE.flames;
    this.counts = {
      ember: 0,
      glow: 0,
      fringe: 0,
      heart: 0,
      scrap: 0,
      smoke: 0,
    };
    let total = 0;
    const starts = {
      ember: 0,
      glow: 0,
      fringe: 0,
      heart: 0,
      scrap: 0,
      smoke: 0,
    };
    for (const kind of FlameCards.KINDS) {
      starts[kind] = total;
      total += kinds[kind].max;
    }
    this.starts = starts;
    this.staged = new Float32Array(total * 7);
    this.spots = FlameCards.attribute(total, 4);
    this.looks = FlameCards.attribute(total, 3);
    this.time = { value: 0 };
    this.daylight = { value: 1 };
    this.lean = { value: new THREE.Vector2() };
    this.origin = { value: new THREE.Vector3() };
    this.geometry = this.createGeometry();
    this.material = this.createMaterial(noise);
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.name = 'Flames';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = FlameCards.ORDER;
    this.mesh.visible = false;
  }

  public setOrigin(point: THREE.Vector3): void {
    this.origin.value.copy(point);
  }

  public addFlame(
    x: number,
    y: number,
    z: number,
    size: number,
    seed: number,
    heat: number,
  ): void {
    this.add('fringe', x, y, z, size, seed, heat);
    this.add('heart', x, y, z, size, seed, heat);
  }

  public add(
    kind: FlameKind,
    x: number,
    y: number,
    z: number,
    size: number,
    seed: number,
    heat: number,
  ): void {
    const { id, max } = FIRE.flames.kinds[kind];
    const index = this.counts[kind];
    if (index >= max || heat <= 0.02) return;
    this.counts[kind] = index + 1;
    const row = (this.starts[kind] + index) * 7;
    const { staged } = this;
    staged[row] = x;
    staged[row + 1] = y;
    staged[row + 2] = z;
    staged[row + 3] = size;
    staged[row + 4] = id;
    staged[row + 5] = seed;
    staged[row + 6] = heat;
  }

  public addEmber(
    x: number,
    y: number,
    z: number,
    seed: number,
    time: number,
    heat: number,
  ): void {
    const rise = (time * (0.35 + seed * 0.3) + seed * 7) % 1;
    const turn = rise * 5 + seed * 40;
    this.add(
      'ember',
      x + Math.sin(turn) * (0.2 + rise * 0.5),
      y + rise * 2.6,
      z + Math.cos(turn * 0.8) * (0.2 + rise * 0.5),
      0.045 + 0.035 * ((seed * 9) % 1),
      seed,
      heat * (1 - rise * rise),
    );
  }

  public addSmoke(
    x: number,
    y: number,
    z: number,
    seed: number,
    age: number,
    size: number,
    heat: number,
    burnsFor = Infinity,
  ): void {
    const { smokeTime, smokeRise, smokeDrift } = FIRE.flames;
    for (let puff = 0; puff < FlameCards.PUFFS; puff++) {
      const pace = smokeTime * (0.8 + 0.4 * ((seed * 3.1 + puff * 0.43) % 1));
      const since = age - 0.3 - ((seed + puff / FlameCards.PUFFS) % 1) * pace;
      if (since < 0) continue;
      const turn = Math.floor(since / pace);
      if (turn * pace > burnsFor) continue;
      const share = since / pace - turn;
      const roll = (seed * 17.3 + puff * 0.61 + turn * 0.377) % 1;
      const angle = roll * Math.PI * 2;
      const spread = (0.15 + share * 0.45) * size * 0.5;
      const carried = smokeDrift * share ** 1.5;
      this.add(
        'smoke',
        x + Math.cos(angle) * spread + this.lean.value.x * carried,
        y + smokeRise * (0.75 + 0.5 * roll) * (1 - (1 - share) ** 1.6),
        z + Math.sin(angle) * spread + this.lean.value.y * carried,
        size * (0.75 + 0.5 * ((roll * 5.3) % 1)) * (0.55 + share * 1.1),
        roll,
        heat * (1 - share * 0.97),
      );
    }
  }

  public update(delta: number, { wind, daylight }: FireAir): void {
    this.daylight.value = THREE.MathUtils.lerp(
      FIRE.flames.nightSmoke,
      1,
      daylight,
    );
    this.time.value = (this.time.value + delta) % FlameCards.TIME_WRAP;
    this.lean.value
      .copy(wind.direction)
      .multiplyScalar(wind.speed * FIRE.flames.lean);
    let drawn = 0;
    for (const kind of FlameCards.KINDS) {
      const start = this.starts[kind];
      for (let index = 0; index < this.counts[kind]; index++) {
        const row = (start + index) * 7;
        this.spots.array.set(this.staged.subarray(row, row + 4), drawn * 4);
        this.looks.array.set(this.staged.subarray(row + 4, row + 7), drawn * 3);
        drawn++;
      }
      this.counts[kind] = 0;
    }
    this.mesh.visible = drawn > 0;
    this.geometry.instanceCount = drawn;
    if (drawn === 0) return;
    for (const attribute of [this.spots, this.looks]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, drawn * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }

  private createGeometry(): THREE.InstancedBufferGeometry {
    const plane = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(plane.getIndex());
    geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.setAttribute('uv', plane.getAttribute('uv'));
    geometry.setAttribute('aSpot', this.spots);
    geometry.setAttribute('aLook', this.looks);
    geometry.instanceCount = 0;
    plane.dispose();
    return geometry;
  }

  private createMaterial(noise: THREE.Texture): THREE.ShaderMaterial {
    const { pale, core, body, rim, glow, smoke } = FIRE.flames;
    noise.wrapS = THREE.RepeatWrapping;
    noise.wrapT = THREE.RepeatWrapping;
    return new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        uTime: this.time,
        uLean: this.lean,
        uOrigin: this.origin,
        uNoise: { value: noise },
        uPale: { value: new THREE.Color(pale) },
        uCore: { value: new THREE.Color(core) },
        uBody: { value: new THREE.Color(body) },
        uRim: { value: new THREE.Color(rim) },
        uGlow: { value: new THREE.Color(glow) },
        uSmoke: { value: new THREE.Color(smoke) },
        uNightGlow: { value: FIRE.flames.nightGlow },
        uDaylight: this.daylight,
      },
    });
  }

  private static attribute(
    count: number,
    size: number,
  ): THREE.InstancedBufferAttribute {
    return new THREE.InstancedBufferAttribute(
      new Float32Array(count * size),
      size,
    ).setUsage(THREE.DynamicDrawUsage);
  }
}
