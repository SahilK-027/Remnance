import * as THREE from 'three';
import liftEmissive from '../../../Shaders/Patches/InsectLift/emissive.glsl';
import liftFragmentPars from '../../../Shaders/Patches/InsectLift/fragmentPars.glsl';
import type {
  SwarmAttribute,
  SwarmConfig,
  SwarmMotion,
  SwarmParams,
  SwarmSetup,
  SwarmUniforms,
} from '../../../Types/insects';
import ClusterMembers from '../Placement/ClusterMembers';
import ClusterStreaming from '../Placement/ClusterStreaming';
import InstanceBatch from '../Placement/InstanceBatch';

export default class InsectSwarm {
  private static readonly MATRIX_SIZE = 16;
  private static readonly ATTRIBUTE_SIZE = 4;
  private static readonly FEAR_SNAP = 0.001;
  private static readonly FLEE_BIAS = 0.4; // matches fleeDirection in insect.glsl, as does the rate
  private static readonly FLEE_RATE = 3.7;

  private readonly rows: Float32Array;
  private readonly fieldCount: number;
  private readonly attributes: readonly SwarmAttribute[];
  private readonly fearAttribute: number;
  private readonly fear: Float32Array;
  private readonly motion: SwarmMotion;
  private readonly spot: THREE.Vector3;
  private readonly config: SwarmConfig;
  private readonly uniforms: SwarmUniforms;
  private readonly batch: InstanceBatch;
  private readonly members: ClusterMembers;
  private readonly streaming: ClusterStreaming;

  public readonly params: SwarmParams;
  public readonly mesh: THREE.InstancedMesh;

  public constructor(setup: SwarmSetup) {
    const { placement, config } = setup;
    const centers = setup.clusters.types[0] ?? new Float32Array();
    this.rows = placement.types[0] ?? new Float32Array();
    this.fieldCount = placement.fieldCount;
    this.attributes = setup.attributes;
    this.fearAttribute = setup.attributes.length;
    this.fear = new Float32Array(this.rows.length / this.fieldCount);
    this.motion = setup.motion;
    this.spot = new THREE.Vector3();
    this.config = config;
    this.uniforms = setup.uniforms;
    this.params = InsectSwarm.defaultParams(config);
    this.batch = new InstanceBatch(
      setup.geometry,
      setup.material,
      this.matrices(),
      [...setup.attributes.map((attribute) => attribute.name), 'aFear'],
      InsectSwarm.ATTRIBUTE_SIZE,
    );
    this.mesh = this.batch.mesh;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.members = new ClusterMembers(
      placement,
      centers.length / 2,
      setup.clusterField,
    );
    this.streaming = new ClusterStreaming({
      centers,
      cellSize: config.gridCellSize,
      unloadMargin: config.unloadMargin,
      minMove: config.minMove,
      onLoad: this.loadCluster,
      onUnload: this.unloadCluster,
    });
    this.applyParams();
  }

  public get totalCount(): number {
    return this.batch.totalCount;
  }

  public get drawnCount(): number {
    return this.batch.activeCount;
  }

  public forEachShown(visit: (position: THREE.Vector3) => void): void {
    if (!this.mesh.visible) return;
    for (let slot = 0; slot < this.batch.activeCount; slot++) {
      this.locate(this.batch.instanceAt(slot), this.spot);
      visit(this.spot);
    }
  }

  public applyParams(): void {
    this.uniforms.uScareHeight.value = this.params.scareHeight;
    this.uniforms.uScareDistance.value = this.params.scareDistance;
    this.streaming.refresh();
  }

  public resetParams(): void {
    Object.assign(this.params, InsectSwarm.defaultParams(this.config));
    this.applyParams();
  }

  public static createUniforms(): SwarmUniforms {
    return {
      uTime: { value: 0 },
      uFade: { value: 1 },
      uPlayerPosition: { value: new THREE.Vector3() },
      uScareHeight: { value: 0 },
      uScareDistance: { value: 0 },
    };
  }

  public static addLift(fragmentShader: string): string {
    return fragmentShader
      .replace('#include <common>', `#include <common>\n${liftFragmentPars}`)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\n${liftEmissive}`,
      );
  }

  public static maskedGeometry(mesh: THREE.Mesh): THREE.BufferGeometry {
    const geometry = mesh.geometry.clone();
    const color = geometry.getAttribute('color');
    const mask = new Float32Array(color.count * 3);
    for (let i = 0; i < color.count; i++) {
      mask[i * 3] = color.getX(i);
      mask[i * 3 + 1] = color.getY(i);
      mask[i * 3 + 2] = color.getZ(i);
    }
    geometry.setAttribute('aWingMask', new THREE.BufferAttribute(mask, 3));
    geometry.deleteAttribute('color');
    return geometry;
  }

  public update(focus: THREE.Vector3, delta: number, fade: number): void {
    const shown = fade > 0 && this.params.visible;
    this.mesh.visible = shown;
    this.streaming.update(focus.x, focus.z, this.params.activeRadius);
    if (shown) {
      this.uniforms.uTime.value += delta;
      this.uniforms.uFade.value = fade;
      this.uniforms.uPlayerPosition.value.copy(focus);
      this.updateFear(focus, delta);
    }
    this.batch.flush();
  }

  public destroy(): void {
    this.mesh.geometry.dispose();
    this.batch.destroy();
  }

  private readonly loadCluster = (cluster: number): void => {
    this.members.forEachInstance(cluster, this.loadInstance);
  };

  private readonly unloadCluster = (cluster: number): void => {
    this.members.forEachInstance(cluster, (instance) => {
      this.batch.unload(instance);
    });
  };

  private readonly loadInstance = (instance: number): void => {
    const row = instance * this.fieldCount;
    this.batch.load(instance);
    this.attributes.forEach(({ fields }, attribute) => {
      fields.forEach((field, component) => {
        const value = this.rows[row + field] ?? 0;
        this.batch.setValue(instance, attribute, value, component);
      });
    });
    this.fear[instance] = 0;
    this.batch.setValue(instance, this.fearAttribute, 0);
  };

  private locate(instance: number, out: THREE.Vector3): void {
    const { rows, uniforms } = this;
    const row = instance * this.fieldCount;
    const [phase = 0, speed = 0, radius = 0, vertical = 0] =
      this.attributes[0]?.fields.map((field) => rows[row + field] ?? 0) ?? [];
    this.motion(uniforms.uTime.value, { phase, speed, radius, vertical }, out);
    const x = rows[row] ?? 0;
    const z = rows[row + 2] ?? 0;
    const player = uniforms.uPlayerPosition.value;
    const away =
      Math.atan2(z - player.z, x - player.x) +
      Math.sin(phase * InsectSwarm.FLEE_RATE) * InsectSwarm.FLEE_BIAS;
    const fear = this.fear[instance] ?? 0;
    const flee = fear * uniforms.uScareDistance.value;
    out.x += x + Math.cos(away) * flee;
    out.y += (rows[row + 1] ?? 0) + fear * uniforms.uScareHeight.value;
    out.z += z + Math.sin(away) * flee;
  }

  private updateFear(focus: THREE.Vector3, delta: number): void {
    const { scare } = this.config;
    const radiusSq = this.params.scareRadius * this.params.scareRadius;
    for (let slot = 0; slot < this.batch.activeCount; slot++) {
      const instance = this.batch.instanceAt(slot);
      const row = instance * this.fieldCount;
      const dx = (this.rows[row] ?? 0) - focus.x;
      const dz = (this.rows[row + 2] ?? 0) - focus.z;
      const target = dx * dx + dz * dz < radiusSq ? 1 : 0;
      const previous = this.fear[instance] ?? 0;
      if (previous === target) continue;

      const rate = target > previous ? scare.rise : scare.fall;
      const next = THREE.MathUtils.lerp(
        previous,
        target,
        Math.min(rate * delta, 1),
      );
      const snapped =
        Math.abs(next - target) < InsectSwarm.FEAR_SNAP ? target : next;
      this.fear[instance] = snapped;
      this.batch.setValue(instance, this.fearAttribute, snapped);
    }
  }

  private matrices(): Float32Array {
    const count = this.fear.length;
    const matrices = new Float32Array(count * InsectSwarm.MATRIX_SIZE);
    const matrix = new THREE.Matrix4();
    for (let instance = 0; instance < count; instance++) {
      const row = instance * this.fieldCount;
      matrix.makeTranslation(
        this.rows[row] ?? 0,
        this.rows[row + 1] ?? 0,
        this.rows[row + 2] ?? 0,
      );
      matrix.toArray(matrices, instance * InsectSwarm.MATRIX_SIZE);
    }
    return matrices;
  }

  private static defaultParams(config: SwarmConfig): SwarmParams {
    return {
      visible: true,
      activeRadius: config.activeRadius,
      scareRadius: config.scare.radius,
      scareHeight: config.scare.height,
      scareDistance: config.scare.distance,
    };
  }
}
