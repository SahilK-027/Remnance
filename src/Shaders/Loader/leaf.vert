uniform float uTime;

attribute vec4 aRect; // atlas offset and scale
attribute vec3 aLook; // haze, opacity, phase

varying vec2 vUv;
varying float vShade;
varying vec2 vLook;

void main() {
  vUv = aRect.xy + uv * aRect.zw;
  vLook = aLook.xy;
  vec3 p = position;
  float bend = 0.22 + 0.12 * sin(uTime * 2.0 + aLook.z);
  p.z += p.x * p.x * bend * 2.0 + abs(p.y) * 0.25;
  vShade = p.x * sin(uTime * 1.3 + aLook.z) * 0.28;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
}
