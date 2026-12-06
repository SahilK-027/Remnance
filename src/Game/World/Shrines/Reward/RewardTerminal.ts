import * as THREE from 'three';
import { SHRINE_HALL } from '../../../../Config/shrines';
import type {
  RewardState,
  RewardTerminalSetup,
} from '../../../../Types/shrines';
import FloorMarker from '../RememberedPath/FloorMarker';

export default class RewardTerminal {
  private readonly screen: THREE.ShaderMaterial;
  private readonly screens: Readonly<Record<RewardState, THREE.Texture>>;
  private readonly colors: Readonly<Record<RewardState, number>>;
  private readonly baseColor: THREE.Color; // the screen's idle tint, restored on destroy
  private readonly ring: FloorMarker; // rune circle on the dais, tinted with the state
  private readonly foot: THREE.Vector3; // hall-local

  public state: RewardState;

  public constructor(setup: RewardTerminalSetup) {
    const { reward } = SHRINE_HALL;
    this.foot = setup.foot.clone();
    this.state = 'locked';
    this.screen = setup.screen;
    this.screens = setup.screens;
    this.colors = setup.colors;
    this.baseColor = this.color.clone();
    this.ring = new FloorMarker(
      setup.parent,
      reward.ringRadius,
      this.colors.locked,
    );
    this.ring.moveTo(this.foot, reward.ringLift);
    this.ring.setTarget(reward.ringOpacity);
    this.redraw();
  }

  public canClaim(feet: THREE.Vector3): boolean {
    const reach = SHRINE_HALL.reward.reach;
    return (
      this.state === 'active' &&
      feet.distanceToSquared(this.foot) < reach * reach
    );
  }

  public setState(state: RewardState): void {
    if (this.state === state) return;
    this.state = state;
    if (state === 'done' || state === 'complete')
      this.ring.kick(SHRINE_HALL.reward.burst);
    this.redraw();
  }

  public update(delta: number): void {
    this.ring.update(delta);
  }

  public destroy(): void {
    this.setUniform('uTextOn', 0);
    this.setUniform('uText', null);
    this.color.copy(this.baseColor);
    this.ring.destroy();
  }

  private get color(): THREE.Color {
    return this.screen.uniforms.uColor?.value as THREE.Color;
  }

  private setUniform(name: string, value: unknown): void {
    const uniform = this.screen.uniforms[name];
    if (uniform) uniform.value = value;
  }

  private redraw(): void {
    const color = this.colors[this.state];
    this.setUniform('uText', this.screens[this.state]);
    this.setUniform('uTextOn', 1);
    this.color.set(color);
    this.ring.setColor(color);
  }
}
