uniform float uTime;
attribute vec3 aSeed; // phase, cycles per s, radius in m, shared with the bubble that pops here
varying vec2 vUv;
varying float vRing; // 0 as the bubble pops, 1 when the ring has faded

void main() {
  float life = fract(uTime * aSeed.y + aSeed.x);
  vRing = clamp((life - 0.76) / 0.22, 0.0, 1.0);
  float shown = step(0.76, life);
  vUv = uv;
  vec3 point = position * aSeed.z * (1.0 + 2.2 * vRing) * shown;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(point, 1.0);
}
