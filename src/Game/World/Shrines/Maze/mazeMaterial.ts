import * as THREE from 'three';
import { MAZE } from '../../../../Config/maze';
import type { MazeUniforms } from '../../../../Types/maze';

interface MazeMaterialSetup {
  readonly shared: MazeUniforms;
  readonly uniforms?: Readonly<Record<string, THREE.IUniform>>;
  readonly vertexShader: string;
  readonly fragmentShader: string;
  readonly side?: THREE.Side;
}

const { cells, cell, lamps, motion } = MAZE;

export const MAZE_LAMP_SLOTS = lamps * 2; // the old maze's lanterns, then the new one's

export const MAZE_DEFINES = {
  MAZE_CELLS: decimal(cells),
  MAZE_CELL: decimal(cell),
  MAZE_REACH: decimal(motion.reach),
  MAZE_DEPTH: decimal(motion.depth),
  MAZE_LAMPS: String(MAZE_LAMP_SLOTS),
  MAZE_SINK_SPREAD: decimal(motion.sink.spread),
  MAZE_SINK_TIME: decimal(motion.sink.time),
  MAZE_RISE_SPREAD: decimal(motion.rise.spread),
  MAZE_RISE_TIME: decimal(motion.rise.time),
  MAZE_TRACE_LEAD: decimal(motion.trace.lead),
  MAZE_TRACE_SPREAD: decimal(motion.trace.spread),
} as const;

export function createMazeMaterial(
  setup: MazeMaterialSetup,
): THREE.ShaderMaterial {
  const { shared, uniforms, vertexShader, fragmentShader, side } = setup;
  return new THREE.ShaderMaterial({
    defines: { ...MAZE_DEFINES },
    uniforms: { ...shared, ...uniforms },
    vertexShader,
    fragmentShader,
    side: side ?? THREE.FrontSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}

function decimal(value: number): string {
  return value.toFixed(4);
}
