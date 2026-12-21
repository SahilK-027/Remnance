attribute vec3 aCentre; // ring's hole centre
attribute vec3 aAcross; // flat unit along the ring's face
attribute vec4 aSeed; // across offset m, depth offset m, phase 0-1, rate 0-1
attribute float aPresence; // 0 taken, 1 there

uniform float uTime;
uniform float uWidth;
uniform float uColumn; // m the streaks rise through
uniform vec2 uLength; // m
uniform vec2 uSpeed; // m/s

varying float vAlpha;
varying vec2 vUv;

#include <common>
#include <fog_pars_vertex>

void main() {
  float speed = mix(uSpeed.x, uSpeed.y, aSeed.w);
  float len = mix(uLength.x, uLength.y, fract(aSeed.w * 7.13 + aSeed.z));
  float travel = uColumn + len;
  float bottom = mod(aSeed.z * travel + uTime * speed, travel) - 0.5 * uColumn - len;

  vec3 depth = vec3(-aAcross.z, 0.0, aAcross.x);
  vec3 root = aCentre + aAcross * aSeed.x + depth * aSeed.y;
  vec3 toCamera = cameraPosition - root;
  toCamera.y = 0.0;
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), toCamera + vec3(1e-4, 0.0, 0.0)));

  vec3 world = root + side * position.x * uWidth;
  world.y += bottom + (position.y + 0.5) * len;

  float middle = bottom + 0.5 * len;
  vAlpha = aPresence * (1.0 - smoothstep(0.25 * uColumn, 0.5 * uColumn, abs(middle)));
  vUv = position.xy + 0.5;

  vec4 mvPosition = viewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
