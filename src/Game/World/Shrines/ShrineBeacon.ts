import * as THREE from 'three';
import { SHRINES } from '../../../Config/shrines';
import beaconFragment from '../../../Shaders/Shrine/beacon.frag';
import beaconVertex from '../../../Shaders/Shrine/beacon.vert';
import moteFragment from '../../../Shaders/Shrine/beaconMotes.frag';
import moteVertex from '../../../Shaders/Shrine/beaconMotes.vert';
import glowFog from '../../../Shaders/Shrine/glowFog.glsl';
import { seededRandom } from '../../Utils/random';

export default class ShrineBeacon {
  private static readonly RENDER_ORDER = -20; // after the sky, before the cloud dome that writes depth
  private static readonly SEED = 4127;
  private static readonly CORE_SHARE = 12; // quad width over the hot core width
  private static readonly START_VIEW_HEIGHT = 1000; // px, stands in until the first resize

  private readonly beamGeometry: THREE.PlaneGeometry;
  private readonly moteGeometry: THREE.BufferGeometry;
  private readonly materials: THREE.ShaderMaterial[];
  private readonly uniforms: {
    uColor: THREE.IUniform<THREE.Color>;
    uOpacity: THREE.IUniform<number>;
    uTime: THREE.IUniform<number>;
    uIntensity: THREE.IUniform<number>;
    uDay: THREE.IUniform<number>;
    uHeight: THREE.IUniform<number>;
    uWidth: THREE.IUniform<number>;
    uStreakSpeed: THREE.IUniform<number>;
    uTopWidth: THREE.IUniform<number>;
    uTaperCurve: THREE.IUniform<number>;
    uFogFloor: THREE.IUniform<number>;
    uRise: THREE.IUniform<number>;
    uSpread: THREE.IUniform<number>;
    uSize: THREE.IUniform<number>;
    uViewHeight: THREE.IUniform<number>;
  };
  private readonly cameraPosition: THREE.Vector3;
  private hasTarget: boolean;
  private opacity: number;
  private elapsed: number; // s the beam has been showing
  private viewHeight: number; // px of the drawing buffer

  public readonly group: THREE.Group;

  public constructor() {
    const { beacon } = SHRINES;
    this.cameraPosition = new THREE.Vector3();
    this.hasTarget = false;
    this.opacity = 0;
    this.elapsed = 0;
    this.viewHeight = ShrineBeacon.START_VIEW_HEIGHT;
    this.uniforms = {
      uColor: { value: new THREE.Color(0xffffff) },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
      uIntensity: { value: beacon.intensity },
      uDay: { value: 1 },
      uHeight: { value: beacon.height },
      uWidth: { value: beacon.width },
      uStreakSpeed: { value: beacon.streakSpeed },
      uTopWidth: { value: beacon.topWidth },
      uTaperCurve: { value: beacon.taperCurve },
      uFogFloor: { value: beacon.fogMinVisibility },
      uRise: { value: beacon.moteRise },
      uSpread: { value: beacon.moteSpread },
      uSize: { value: beacon.moteSize },
      uViewHeight: { value: ShrineBeacon.START_VIEW_HEIGHT },
    };
    this.beamGeometry = new THREE.PlaneGeometry(1, 1);
    this.moteGeometry = ShrineBeacon.createMoteGeometry(beacon.moteCount);
    this.materials = [
      this.createMaterial(beaconVertex, beaconFragment, THREE.DoubleSide),
      this.createMaterial(moteVertex, moteFragment, THREE.FrontSide),
    ];
    const [beamMaterial, moteMaterial] = this.materials;
    const beam = new THREE.Mesh(this.beamGeometry, beamMaterial);
    const motes = new THREE.Points(this.moteGeometry, moteMaterial);
    this.group = new THREE.Group();
    this.group.name = 'Shrine beacon';
    this.group.visible = false;
    for (const object of [beam, motes]) {
      object.frustumCulled = false;
      object.renderOrder = ShrineBeacon.RENDER_ORDER;
      this.group.add(object);
    }
  }

  public setTarget(position: THREE.Vector3 | null, color: number): void {
    this.hasTarget = position !== null;
    if (!position) return;
    this.group.position.copy(position);
    this.uniforms.uColor.value.set(color);
  }

  public update(
    focus: THREE.Vector3,
    camera: THREE.PerspectiveCamera,
    delta: number,
    hour: number,
  ): void {
    const { beacon } = SHRINES;
    let want = 0;
    if (this.hasTarget) {
      const gap = Math.hypot(
        focus.x - this.group.position.x,
        focus.z - this.group.position.z,
      );
      want = THREE.MathUtils.smoothstep(gap, beacon.nearHide, beacon.nearFull);
    }
    this.opacity +=
      (want - this.opacity) * (1 - Math.exp(-beacon.fadeSpeed * delta));
    if (this.opacity < beacon.hideOpacity) {
      this.opacity = 0;
      this.group.visible = false;
      return;
    }
    this.elapsed += delta;
    this.group.visible = true;
    const uniforms = this.uniforms;
    uniforms.uTime.value = this.elapsed;
    uniforms.uOpacity.value =
      this.opacity *
      (1 -
        beacon.pulse * (0.5 + 0.5 * Math.sin(this.elapsed * beacon.pulseRate)));
    uniforms.uDay.value = ShrineBeacon.dayFactor(hour);
    camera.getWorldPosition(this.cameraPosition);
    const span = this.cameraPosition.distanceTo(this.group.position);
    const perPixel =
      (2 * span * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) /
      this.viewHeight;
    uniforms.uWidth.value = Math.max(
      beacon.width,
      perPixel * beacon.minPixelWidth * ShrineBeacon.CORE_SHARE,
    );
  }

  public resize(height: number, dpr: number): void {
    this.viewHeight = height;
    this.uniforms.uViewHeight.value = height * dpr;
  }

  public destroy(): void {
    this.beamGeometry.dispose();
    this.moteGeometry.dispose();
    for (const material of this.materials) material.dispose();
  }

  private createMaterial(
    vertexShader: string,
    fragment: string,
    side: THREE.Side,
  ): THREE.ShaderMaterial {
    const material = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
      vertexShader,
      fragmentShader: `${glowFog}\n${fragment}`,
      side,
      fog: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    Object.assign(material.uniforms, this.uniforms);
    return material;
  }

  private static createMoteGeometry(count: number): THREE.BufferGeometry {
    const random = seededRandom(ShrineBeacon.SEED);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) seeds[i] = random();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(count * 3), 3),
    );
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    return geometry;
  }

  private static dayFactor(hour: number): number {
    const { smoothstep } = THREE.MathUtils;
    const { dawn, dusk } = SHRINES.beacon;
    return (
      smoothstep(hour, dawn[0], dawn[1]) *
      (1 - smoothstep(hour, dusk[0], dusk[1]))
    );
  }
}
