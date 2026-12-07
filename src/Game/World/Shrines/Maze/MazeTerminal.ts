import type * as THREE from 'three';
import { MAZE } from '../../../../Config/maze';
import type { MazeLook } from '../../../../Types/maze';

export default class MazeTerminal {
  private readonly screen: THREE.ShaderMaterial;
  private readonly screens: MazeLook['screens'];
  private readonly baseColor: THREE.Color; // the screen's idle tint, restored on destroy

  public constructor(
    screen: THREE.ShaderMaterial,
    screens: MazeLook['screens'],
  ) {
    this.screen = screen;
    this.screens = screens;
    this.baseColor = this.color.clone();
    this.show(false);
  }

  public show(isSolved: boolean): void {
    const { colors } = MAZE.terminal;
    this.setUniform(
      'uText',
      isSolved ? this.screens.solved : this.screens.ready,
    );
    this.setUniform('uTextOn', 1);
    this.color.set(isSolved ? colors.solved : colors.ready);
  }

  public destroy(): void {
    this.setUniform('uTextOn', 0);
    this.setUniform('uText', null);
    this.color.copy(this.baseColor);
  }

  private get color(): THREE.Color {
    return this.screen.uniforms.uColor?.value as THREE.Color;
  }

  private setUniform(name: string, value: unknown): void {
    const uniform = this.screen.uniforms[name];
    if (uniform) uniform.value = value;
  }
}
