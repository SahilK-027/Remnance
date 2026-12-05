uniform float uTime;
uniform float uRise;
uniform float uSpread;
uniform float uSize;
uniform float uViewHeight; // px of the drawing buffer

attribute float aSeed;

varying float vFade;

#include <common>
#include <fog_pars_vertex>

void main() {
  float speed = 0.06 + aSeed * 0.05;
  float climb = fract(aSeed * 7.31 + uTime * speed);
  float angle = aSeed * 40.0 + climb * 9.0;
  float radius = uSpread * (0.35 + 0.65 * fract(aSeed * 13.7)) * (1.0 - climb * 0.6);
  vec3 local = vec3(cos(angle) * radius, climb * uRise, sin(angle) * radius);
  vFade = smoothstep(0.0, 0.1, climb) * (1.0 - smoothstep(0.6, 1.0, climb));
  vec4 mvPosition = modelViewMatrix * vec4(local, 1.0);
  gl_PointSize = clamp(uSize * uViewHeight / max(-mvPosition.z, 1.0), 1.5, 24.0);
  gl_Position = projectionMatrix * mvPosition;

  #include <fog_vertex>
}
