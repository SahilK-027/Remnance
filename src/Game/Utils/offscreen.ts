import type * as THREE from 'three';

export function fitTarget(
  renderer: THREE.WebGLRenderer,
  target: THREE.WebGLRenderTarget,
  share: number,
  bufferSize: THREE.Vector2,
): void {
  renderer.getDrawingBufferSize(bufferSize);
  const width = Math.max(2, Math.round(bufferSize.x * share));
  const height = Math.max(2, Math.round(bufferSize.y * share));
  if (target.width !== width || target.height !== height)
    target.setSize(width, height);
}

export function renderOffscreen(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Object3D,
  camera: THREE.Camera,
  target: THREE.WebGLRenderTarget,
  clearColor: THREE.ColorRepresentation,
  savedClearColor: THREE.Color,
  clearAlpha = 1,
): void {
  const previousTarget = renderer.getRenderTarget();
  const previousAlpha = renderer.getClearAlpha();
  renderer.getClearColor(savedClearColor);
  const previousShadowAuto = renderer.shadowMap.autoUpdate;
  const previousAutoClear = renderer.autoClear;
  renderer.shadowMap.autoUpdate = false;
  renderer.autoClear = true;
  renderer.setRenderTarget(target);
  renderer.setClearColor(clearColor, clearAlpha);
  renderer.clear(true, true, false);
  renderer.render(scene, camera);
  renderer.shadowMap.autoUpdate = previousShadowAuto;
  renderer.autoClear = previousAutoClear;
  renderer.setClearColor(savedClearColor, previousAlpha);
  renderer.setRenderTarget(previousTarget);
}
