import * as THREE from 'three';
import { TORCH } from '../../../Config/torch';
import noise from '../../../Shaders/Chunks/planeNoise.glsl';
import fragmentShader from '../../../Shaders/Torch/flame.frag';
import vertexShader from '../../../Shaders/Torch/flame.vert';
import type { FlameMesh, FlameShape } from '../../../Types/torch';

export function createFlameMesh(
  { size, foot, clear }: FlameShape,
  uniforms: Record<string, THREE.IUniform>,
): FlameMesh {
  const { core, body, rim, order } = TORCH.flame;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader: `${noise}\n${fragmentShader}`,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      side: THREE.DoubleSide,
      uniforms: {
        ...uniforms,
        uSize: { value: new THREE.Vector2(...size) },
        uFoot: { value: foot },
        uClear: { value: clear },
        uCore: { value: new THREE.Vector3(...core) },
        uBody: { value: new THREE.Vector3(...body) },
        uRim: { value: new THREE.Vector3(...rim) },
      },
    }),
  );
  mesh.renderOrder = order;
  return mesh;
}
