uniform float uTime;
uniform float uHover; // m
uniform float uBob; // m
uniform float uOrbScale;
uniform float uScale; // px of a size 1 spark at 1 m

attribute vec3 aCentre; // ground under the key
attribute vec4 aSeed; // angle, radius, phase, speed
attribute float aSize;
attribute float aTake;
attribute float aPhase;
attribute vec3 aColor;

varying float vTwinkle;
varying vec3 vColor;

#include <common>
#include <fog_pars_vertex>

void main() {
  float time = uTime + aPhase;
  float angle = aSeed.x + time * aSeed.w;
  float life = fract(aSeed.z + time * 0.12);
  float radius = aSeed.y * (1.0 + aTake * 4.5) * (0.85 + 0.15 * sin(time * 1.3 + aSeed.z * 9.0));
  vec3 local = vec3(cos(angle) * radius, (life - 0.5) * 2.2 + sin(time + aSeed.z * 20.0) * 0.12, sin(angle) * radius);
  float swell = 1.0 + (1.0 - (1.0 - aTake) * (1.0 - aTake)) * 0.7;
  vec3 orb = aCentre + vec3(0.0, uHover + sin(time * 1.6) * uBob, 0.0);
  vec3 world = orb + local * uOrbScale * swell;
  vTwinkle = (0.45 + 0.55 * sin(time * 4.0 + aSeed.z * 31.0)) * sin(life * PI) * (1.0 - aTake);
  vColor = aColor;
  vec4 mvPosition = viewMatrix * vec4(world, 1.0);
  gl_PointSize = clamp(aSize * uScale / max(-mvPosition.z, 0.5), 2.0, 13.0) * (1.0 + aTake);
  gl_Position = projectionMatrix * mvPosition;

  #include <fog_vertex>
}
