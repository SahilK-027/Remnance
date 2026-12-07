#include "../../Chunks/dustNoise.glsl"

uniform float uProgress;
uniform float uSeed;
uniform float uLumps;
uniform vec3 uDustColor;
uniform float uLitMul;
uniform float uShadeMul;
varying vec2 vDustUv;

float crownHash(float n) {
  return fract(sin(n) * 43758.5453);
}

// x lattice wraps every period cells, seamless round the crown
float crownNoise(vec2 p, float period) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float x0 = mod(i.x, period);
  float x1 = mod(i.x + 1.0, period);
  return mix(mix(dustHash(vec2(x0, i.y)), dustHash(vec2(x1, i.y)), f.x),
             mix(dustHash(vec2(x0, i.y + 1.0)), dustHash(vec2(x1, i.y + 1.0)), f.x), f.y);
}
