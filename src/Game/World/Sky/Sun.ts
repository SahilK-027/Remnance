import * as THREE from 'three';
import { SKY } from '../../../Config/sky';
import type { SunTiming } from '../../../Types/dayNight';
import type { SunColorsConfig } from '../../../Types/sky';

interface SunStop {
  readonly at: number; // share of the day from sunrise to sunset
  readonly sun: THREE.Color;
  readonly glow: THREE.Color;
}

export interface SunUniforms {
  readonly uSunDirection: THREE.IUniform<THREE.Vector3>;
  readonly uSunRadius: THREE.IUniform<number>;
  readonly uSunGlowIntensity: THREE.IUniform<number>;
  readonly uSunColor: THREE.IUniform<THREE.Color>;
  readonly uSunGlowColor: THREE.IUniform<THREE.Color>;
  readonly uSunVisible: THREE.IUniform<number>;
}

export default class Sun {
  private static readonly DISC_BRIGHTNESS = 10; // HDR disc so it stays white-hot through tone mapping
  private static readonly MESH_DISTANCE = 2040; // m from the camera, beyond the mountains and inside the far plane
  private static readonly MESH_RADIUS_PER_UNIT = 0.0048 * 1.04; // rad per sun radius unit, the sky disc plus a cover margin
  private static readonly MESH_COLOR = new THREE.Color(1, 0.95, 0.85);

  private readonly stops: readonly SunStop[];

  public readonly uniforms: SunUniforms;
  public readonly direction: THREE.Vector3;
  public readonly glowColor: THREE.Color;
  public readonly color: THREE.Color; // disc colour before the HDR boost
  public readonly mesh: THREE.Mesh<
    THREE.SphereGeometry,
    THREE.MeshBasicMaterial
  >; // visible disc and god ray source
  public hidden: boolean; // rain season keeps the disc behind the cloud

  public constructor() {
    const { colors } = SKY.sun;
    this.stops = [
      Sun.stop(0, colors.sunrise),
      Sun.stop(0.15, colors.morning),
      Sun.stop(0.4, colors.noon),
      Sun.stop(0.6, colors.noon),
      Sun.stop(0.85, colors.afternoon),
      Sun.stop(1, colors.sunset),
    ];
    this.direction = new THREE.Vector3(0, 1, 0);
    this.glowColor = new THREE.Color();
    this.color = new THREE.Color();
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(
        SKY.sun.radius * Sun.MESH_DISTANCE * Sun.MESH_RADIUS_PER_UNIT,
        32,
        16,
      ),
      new THREE.MeshBasicMaterial({
        color: Sun.MESH_COLOR,
        depthWrite: false,
      }),
    );
    this.hidden = false;
    this.uniforms = {
      uSunDirection: { value: this.direction },
      uSunRadius: { value: SKY.sun.radius },
      uSunGlowIntensity: { value: SKY.sun.glowIntensity },
      uSunColor: { value: new THREE.Color() },
      uSunGlowColor: { value: this.glowColor },
      uSunVisible: { value: 1 },
    };
  }

  public update(hour: number, timing: SunTiming): void {
    const { sunrise, sunset } = timing;
    const { arcOvershoot, hiddenDip } = SKY.sun;
    const halfPi = Math.PI / 2;
    const isUp = hour >= sunrise && hour <= sunset;
    const progress = (hour - sunrise) / (sunset - sunrise);

    let angle: number;
    if (isUp) {
      const start = -halfPi - arcOvershoot;
      angle = start + progress * 2 * (halfPi + arcOvershoot);
    } else {
      angle = hour < sunrise ? -halfPi - hiddenDip : halfPi + hiddenDip;
    }
    this.direction.set(Math.sin(angle), Math.cos(angle), 0);
    this.mesh.position.copy(this.direction).multiplyScalar(Sun.MESH_DISTANCE);

    const visible = isUp && !this.hidden;
    this.mesh.visible = visible;
    this.uniforms.uSunVisible.value = visible ? 1 : 0;
    if (visible) this.updateColors(progress);
  }

  public destroy(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }

  private updateColors(progress: number): void {
    const stops = this.stops;
    let index = 1;
    while (index < stops.length - 1 && progress >= (stops[index]?.at ?? 1)) {
      index++;
    }
    const from = stops[index - 1];
    const to = stops[index];
    if (!from || !to) return;
    const amount = THREE.MathUtils.clamp(
      (progress - from.at) / (to.at - from.at),
      0,
      1,
    );
    this.color.lerpColors(from.sun, to.sun, amount);
    this.uniforms.uSunColor.value
      .copy(this.color)
      .multiplyScalar(Sun.DISC_BRIGHTNESS);
    this.glowColor.lerpColors(from.glow, to.glow, amount);
  }

  private static stop(at: number, colors: SunColorsConfig): SunStop {
    return {
      at,
      sun: new THREE.Color(colors.sun),
      glow: new THREE.Color(colors.glow),
    };
  }
}
