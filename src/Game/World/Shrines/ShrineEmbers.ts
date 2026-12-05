import * as THREE from 'three';
import { SHRINE_RENDER_ORDER, SHRINES } from '../../../Config/shrines';
import fragmentShader from '../../../Shaders/Shrine/embers.frag';
import vertexShader from '../../../Shaders/Shrine/embers.vert';
import { pointScale } from '../../Utils/pointScale';

export default class ShrineEmbers {
  private static readonly START_SCALE = 500; // point scale until the first resize
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly uniforms: {
    uPulse: THREE.IUniform<number>;
    uElapsed: THREE.IUniform<number>;
    uRiseHeight: THREE.IUniform<number>;
    uSize: THREE.IUniform<number>;
    uScale: THREE.IUniform<number>;
    uOpacity: THREE.IUniform<number>;
  };

  public readonly points: THREE.Points;

  public constructor(color: number, random: () => number) {
    const { embers, innerRadius } = SHRINES;
    const data = new Float32Array(embers.count * 4);
    const flicker = new Float32Array(embers.count * 2);
    for (let i = 0; i < embers.count; i++) {
      const angle = random() * Math.PI * 2;
      const radius = innerRadius * (0.2 + random() * 0.8);
      data.set(
        [
          Math.cos(angle) * radius,
          Math.sin(angle) * radius,
          embers.riseSpeed * (0.6 + random() * 0.8),
          random(),
        ],
        i * 4,
      );
      flicker.set([random() * Math.PI * 2, 2 + random() * 4], i * 2);
    }
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(embers.count * 3), 3),
    );
    this.geometry.setAttribute('aEmber', new THREE.BufferAttribute(data, 4));
    this.geometry.setAttribute(
      'aFlicker',
      new THREE.BufferAttribute(flicker, 2),
    );
    const hsl = { h: 0, s: 0, l: 0 };
    new THREE.Color(color).getHSL(hsl);
    this.uniforms = {
      uPulse: { value: 0 },
      uElapsed: { value: 0 },
      uRiseHeight: { value: embers.riseHeight },
      uSize: { value: embers.size },
      uScale: { value: ShrineEmbers.START_SCALE },
      uOpacity: { value: 0 },
    };
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        ...this.uniforms,
        uCore: {
          value: new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s), 0.8),
        },
        uBright: {
          value: new THREE.Color().setHSL(
            hsl.h,
            Math.min(1, hsl.s * 1.15),
            Math.min(0.72, hsl.l + 0.1),
          ),
        },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = SHRINE_RENDER_ORDER.outdoorEmbers;
  }

  public update(pulse: number, elapsed: number, glow: number): void {
    this.uniforms.uPulse.value = pulse;
    this.uniforms.uElapsed.value = elapsed;
    this.uniforms.uOpacity.value = glow * SHRINES.embers.opacity;
  }

  public resize(height: number, dpr: number): void {
    this.uniforms.uScale.value = pointScale(height, dpr);
  }

  public destroy(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
