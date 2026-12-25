import * as THREE from 'three';
import type { ShaderWarmUpSetup, WarmUpStage } from '../../Types/warmUp';

export async function warmShaders(setup: ShaderWarmUpSetup): Promise<void> {
  const plain = compileStage(setup, 'plain');
  const dissolve = compileStage(setup, 'dissolve');
  await Promise.all([plain, dissolve]);
  drawOnce(setup);
}

export async function warmObjects(
  { renderer, scene, camera, target }: Omit<ShaderWarmUpSetup, 'targets'>,
  roots: readonly THREE.Object3D[],
): Promise<void> {
  const previous = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  const compiled = roots.map((root) =>
    renderer.compileAsync(root, camera, scene),
  );
  renderer.setRenderTarget(previous);
  await Promise.all(compiled);
}

function drawOnce(setup: ShaderWarmUpSetup): void {
  const { renderer, scene, camera, target } = setup;
  const hidden = showHidden(scene);
  const previous = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  renderer.setRenderTarget(previous);
  for (const object of hidden) object.visible = false;
}

function showHidden(scene: THREE.Scene): THREE.Object3D[] {
  const hidden: THREE.Object3D[] = [];
  scene.traverse((object) => {
    if (object.visible || object instanceof THREE.Light) return;
    hidden.push(object);
    object.visible = true;
  });
  return hidden;
}

function compileStage(
  setup: ShaderWarmUpSetup,
  stage: WarmUpStage,
): Promise<THREE.Object3D> {
  const { renderer, scene, camera, target, targets } = setup;
  for (const one of targets) one.setWarmUp(stage);
  const hidden = showHidden(scene);
  const previous = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  const compiled = renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(previous);
  for (const object of hidden) object.visible = false;
  for (const one of targets) one.setWarmUp('off');
  return compiled;
}
