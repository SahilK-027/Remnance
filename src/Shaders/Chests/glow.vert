attribute float aSeed;
attribute float aCore;

varying vec2 vUv;
varying float vSeed;
varying float vCore;

void main() {
  vUv = uv;
  vSeed = aSeed;
  vCore = aCore;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
