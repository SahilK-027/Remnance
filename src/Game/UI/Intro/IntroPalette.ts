import * as THREE from 'three';
import type { IntroScene, SkyState } from '../../../Types/intro';
import IntroArt from './IntroArt';

export default class IntroPalette {
  private static readonly VEIL_START = 4; // s into the scene
  private static readonly VEIL_LENGTH = 6; // s

  private readonly from: SkyState;
  private readonly target: SkyState;
  private since: number; // s, when the current blend began

  public readonly current: SkyState;

  public constructor(first: IntroScene) {
    this.from = IntroPalette.state();
    this.target = IntroPalette.state();
    this.current = IntroPalette.state();
    this.since = 0;
    IntroPalette.read(this.current, first);
    IntroPalette.copy(this.from, this.current);
  }

  public change(now: number): void {
    IntroPalette.copy(this.from, this.current);
    this.since = now;
  }

  public update(
    scene: IntroScene,
    local: number,
    now: number,
    length: number,
  ): void {
    const { from, target, current } = this;
    IntroPalette.read(target, scene);
    const veilTo = scene.palette.veilTo;
    if (veilTo !== null) {
      const ramp = THREE.MathUtils.smoothstep(
        local,
        IntroPalette.VEIL_START,
        IntroPalette.VEIL_START + IntroPalette.VEIL_LENGTH,
      );
      target.veil += (veilTo - target.veil) * ramp;
    }
    const blend = THREE.MathUtils.smoothstep(now - this.since, 0, length);
    const mix = THREE.MathUtils.lerp;
    current.top.lerpColors(from.top, target.top, blend);
    current.bottom.lerpColors(from.bottom, target.bottom, blend);
    current.fog.lerpColors(from.fog, target.fog, blend);
    current.glow.lerpColors(from.glow, target.glow, blend);
    current.ink.lerpColors(from.ink, target.ink, blend);
    current.glowAt.lerpVectors(from.glowAt, target.glowAt, blend);
    current.glowStrength = mix(from.glowStrength, target.glowStrength, blend);
    current.shafts = mix(from.shafts, target.shafts, blend);
    current.sun = mix(from.sun, target.sun, blend);
    current.fogAmount = mix(from.fogAmount, target.fogAmount, blend);
    current.veil = mix(from.veil, target.veil, blend);
  }

  private static state(): SkyState {
    return {
      top: new THREE.Color(),
      bottom: new THREE.Color(),
      fog: new THREE.Color(),
      glow: new THREE.Color(),
      ink: new THREE.Color(),
      glowAt: new THREE.Vector2(),
      glowStrength: 0,
      shafts: 0,
      sun: 0,
      fogAmount: 0,
      veil: 0,
      creep: 0,
    };
  }

  private static read(state: SkyState, scene: IntroScene): void {
    const palette = scene.palette;
    state.top.copy(IntroArt.color(palette.top));
    state.bottom.copy(IntroArt.color(palette.bottom));
    state.fog.copy(IntroArt.color(palette.fog));
    state.glow.copy(IntroArt.color(palette.glow));
    state.ink.copy(IntroArt.color(palette.ink));
    state.glowAt.set(palette.glowAt[0], palette.glowAt[1]);
    state.glowStrength = palette.glowStrength;
    state.shafts = palette.shafts;
    state.sun = palette.sun;
    state.fogAmount = palette.fogAmount;
    state.veil = palette.veil;
  }

  private static copy(state: SkyState, source: SkyState): void {
    state.top.copy(source.top);
    state.bottom.copy(source.bottom);
    state.fog.copy(source.fog);
    state.glow.copy(source.glow);
    state.ink.copy(source.ink);
    state.glowAt.copy(source.glowAt);
    state.glowStrength = source.glowStrength;
    state.shafts = source.shafts;
    state.sun = source.sun;
    state.fogAmount = source.fogAmount;
    state.veil = source.veil;
  }
}
