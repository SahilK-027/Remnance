import * as THREE from 'three';
import { TORCH } from '../../../Config/torch';
import { YUTA_CAMP } from '../../../Config/yuta';
import type { FlameMesh } from '../../../Types/torch';
import { createFlameMesh } from '../../Entities/Torch/flameMesh';

export default class CampFire {
  private readonly uniforms: {
    readonly uFlow: THREE.IUniform<number>;
    readonly uShare: THREE.IUniform<THREE.Vector2>;
  };
  private readonly light: THREE.PointLight; // stays in the scene unlit, since a change in the light count recompiles every shader
  private time: number;

  public readonly mesh: FlameMesh;

  public constructor(scene: THREE.Scene) {
    this.time = 0;
    this.uniforms = {
      uFlow: { value: 0 },
      uShare: { value: new THREE.Vector2(1, 1) },
    };
    this.mesh = createFlameMesh(YUTA_CAMP.fire, {
      ...this.uniforms,
      uGust: { value: 0 },
      uGlow: { value: 1 },
      uLean: { value: new THREE.Vector3() },
    });
    this.mesh.name = 'CampFire';
    const { color, intensity, distance, decay } = TORCH.light;
    this.light = new THREE.PointLight(color, intensity, distance, decay);
    this.light.layers.enableAll();
    scene.add(this.light);
  }

  public place(spot: THREE.Vector3): void {
    this.mesh.position.copy(spot);
    this.mesh.position.y += YUTA_CAMP.fire.lift;
    this.light.position.copy(spot);
    this.light.position.y += TORCH.light.lift;
  }

  public putOut(): void {
    this.mesh.visible = false;
    this.light.intensity = 0;
  }

  public update(delta: number, wetness: number): void {
    const { rain } = TORCH;
    const { flow, flicker } = TORCH.flame;
    this.time += delta;
    this.uniforms.uFlow.value += delta * flow.still;
    let brightness = 1;
    for (const [amplitude, rate, phase] of flicker)
      brightness += Math.sin(this.time * rate + phase) * amplitude;
    this.uniforms.uShare.value.set(
      THREE.MathUtils.lerp(1, rain.campFire[0], wetness),
      THREE.MathUtils.lerp(1, rain.campFire[1], wetness),
    );
    this.light.intensity =
      TORCH.light.intensity *
      brightness *
      THREE.MathUtils.lerp(1, rain.light, wetness);
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.light.removeFromParent();
    this.light.dispose();
  }
}
