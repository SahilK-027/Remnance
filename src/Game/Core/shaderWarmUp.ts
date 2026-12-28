import * as THREE from 'three';
import type {
  CompiledProgram,
  ShaderWarmUpSetup,
  WarmUpStage,
} from '../../Types/warmUp';

const FRAME_MS = 34; // long enough for the loading screen to draw
const WATCH_MS = 50;

export async function warmShaders(setup: ShaderWarmUpSetup): Promise<void> {
  await showFrame();
  const plain = compileStage(setup, 'plain');
  await showFrame();
  const dissolve = compileStage(setup, 'dissolve');
  const watch = window.setInterval(() => {
    setup.onProgress(readyShare(setup.renderer));
  }, WATCH_MS);
  try {
    await Promise.all([plain, dissolve]);
  } finally {
    window.clearInterval(watch);
  }
  setup.onProgress(1);
  await showFrame();
  drawOnce(setup);
}

export async function warmObjects(
  {
    renderer,
    scene,
    camera,
    target,
  }: Omit<ShaderWarmUpSetup, 'targets' | 'onProgress'>,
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

function showFrame(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, FRAME_MS);
  });
}

function readyShare(renderer: THREE.WebGLRenderer): number {
  const programs = (renderer.info.programs ?? []) as CompiledProgram[];
  if (programs.length === 0) return 0;
  return programs.filter((one) => one.isReady()).length / programs.length;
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
