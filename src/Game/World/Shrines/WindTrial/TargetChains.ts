import * as THREE from 'three';
import { WIND_TRIAL } from '../../../../Config/windTrial';
import type { ShrineTrialHost } from '../../../../Types/shrines';
import { extendShader } from '../../../Utils/shaderPatch';

interface Chain {
  readonly chain: THREE.Group;
  readonly pennant: THREE.Group;
  readonly bottom: number; // m, modelled lowest link
  readonly axisZ: number; // m, the chain's hall-local z
  readonly scale: THREE.Matrix4;
  readonly turn: THREE.Matrix4;
  readonly lift: THREE.Matrix4;
  offsetX: number;
  length: number; // m, ceiling to the target's top
  lowered: number; // 0 up in the ceiling, 1 down
  lowerTo: number;
}

export default class TargetChains {
  private readonly chains: Chain[];
  private readonly ceiling: { value: number }; // world height above which links are cut away
  private readonly spin: THREE.Matrix4;
  private readonly back: THREE.Matrix4;
  private swing: number; // rad, pennant turn

  public constructor(host: ShrineTrialHost) {
    this.ceiling = { value: host.group.position.y + WIND_TRIAL.chains.ceiling };
    this.spin = new THREE.Matrix4();
    this.back = new THREE.Matrix4();
    this.swing = 0;
    this.chains = WIND_TRIAL.rounds.map((round) => {
      const chain = host.part(round.chain);
      const pennant = host.part(round.pennant);
      if (!chain || !pennant)
        throw new Error(`Wind trial chain "${round.chain}" is missing`);
      for (const part of [chain, pennant]) {
        part.matrixAutoUpdate = false;
        part.traverse((child) => {
          const material: unknown =
            child instanceof THREE.Mesh ? child.material : null;
          if (material instanceof THREE.Material) this.clip(material);
        });
      }
      const bounds = new THREE.Box3().setFromObject(chain);
      return {
        chain,
        pennant,
        bottom: bounds.min.y - host.group.position.y,
        axisZ: (bounds.min.z + bounds.max.z) / 2 - host.group.position.z,
        scale: new THREE.Matrix4(),
        turn: new THREE.Matrix4(),
        lift: new THREE.Matrix4(),
        offsetX: 0,
        length: 0,
        lowered: 0,
        lowerTo: 0,
      };
    });
    for (const chain of this.chains) {
      chain.length = WIND_TRIAL.chains.ceiling - chain.bottom;
      this.pose(chain);
    }
  }

  public fit(index: number, x: number, top: number): void {
    const chain = this.chains[index];
    if (!chain) return;
    chain.offsetX = x;
    chain.length = WIND_TRIAL.chains.ceiling - top;
    this.pose(chain);
  }

  public lower(index: number, isInstant: boolean): void {
    const chain = this.chains[index];
    if (!chain) return;
    chain.lowerTo = 1;
    if (isInstant) chain.lowered = 1;
    this.pose(chain);
  }

  public raiseAll(): void {
    for (const chain of this.chains) {
      chain.lowered = 0;
      chain.lowerTo = 0;
      this.pose(chain);
    }
  }

  public raise(index: number): void {
    const chain = this.chains[index];
    if (chain) chain.lowerTo = 0;
  }

  public isDown(index: number): boolean {
    return (this.chains[index]?.lowered ?? 0) >= 1;
  }

  public isUp(index: number): boolean {
    return (this.chains[index]?.lowered ?? 0) <= 0;
  }

  public drop(index: number): number {
    const chain = this.chains[index];
    if (!chain) return 0;
    return (
      chain.length * (1 - THREE.MathUtils.smootherstep(chain.lowered, 0, 1))
    );
  }

  public update(delta: number, wind: number): void {
    const { lowerTime, swing, swingRate } = WIND_TRIAL.chains;
    const target = THREE.MathUtils.clamp(wind / 8, -1, 1) * swing;
    this.swing += (target - this.swing) * Math.min(1, delta * swingRate);
    for (const chain of this.chains) {
      const step = delta / lowerTime;
      if (chain.lowered < chain.lowerTo)
        chain.lowered = Math.min(chain.lowerTo, chain.lowered + step);
      else if (chain.lowered > chain.lowerTo)
        chain.lowered = Math.max(chain.lowerTo, chain.lowered - step);
      this.pose(chain);
    }
  }

  private pose(chain: Chain): void {
    const ceiling = WIND_TRIAL.chains.ceiling;
    const stretch = chain.length / (ceiling - chain.bottom);
    const drop =
      chain.length * (1 - THREE.MathUtils.smootherstep(chain.lowered, 0, 1));
    chain.scale.makeScale(1, stretch, 1);
    chain.lift.makeTranslation(
      chain.offsetX,
      ceiling * (1 - stretch) + drop,
      0,
    );
    chain.chain.matrix.multiplyMatrices(chain.lift, chain.scale);
    chain.turn
      .makeTranslation(0, 0, chain.axisZ)
      .multiply(this.spin.makeRotationY(this.swing))
      .multiply(this.back.makeTranslation(0, 0, -chain.axisZ));
    chain.pennant.matrix.multiplyMatrices(chain.chain.matrix, chain.turn);
    const isShown = chain.lowered > 0;
    chain.chain.visible = isShown;
    chain.pennant.visible = isShown;
    chain.chain.updateMatrixWorld(true);
    chain.pennant.updateMatrixWorld(true);
  }

  private clip(material: THREE.Material): void {
    const ceiling = this.ceiling;
    extendShader(material, 'chainCeiling', (shader) => {
      shader.uniforms.uCeiling = ceiling;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying float vHeight;',
        )
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nvHeight = (modelMatrix * vec4(transformed, 1.0)).y;',
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying float vHeight;\nuniform float uCeiling;',
        )
        .replace(
          '#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\nif (vHeight > uCeiling) discard;',
        );
    });
  }
}
