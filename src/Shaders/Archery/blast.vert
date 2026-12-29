attribute vec3 aOffset; // where the lump ends up, 1 is the edge of the blast
attribute vec4 aLump; // size, start, seed and how much of a spike it is

uniform float uProgress;
uniform float uScale;
uniform float uSeed;
uniform float uEndGrowth; // how much the lumps grow and spread at the end, below 0 they shrink
uniform float uGrounded; // 1 on the ground, 0 lumps go every way

varying vec3 vPoint; // in the blast's own space, 1 is its edge
varying vec3 vDirection;
varying vec3 vNormal;
varying vec3 vViewNormal;
varying vec3 vViewDirection;
varying float vAge;
varying float vLumpSeed;

#include ./noise3d.glsl;

void main() {
  float age = clamp((uProgress - aLump.y) / (1.0 - aLump.y), 0.0, 1.0);
  float grow = 1.0 - pow(1.0 - age, 5.0);
  vec3 offset = aOffset;
  offset.y *= mix(aLump.z < 0.5 ? -1.0 : 1.0, 1.0, uGrounded);
  vec3 outward = normalize(offset + vec3(0.0, 0.001, 0.0));

  vec3 direction = normalize(position);
  float swell = sineNoise(direction * 1.9 + aLump.z * 37.0 + uSeed * 11.0);
  vec3 lump = direction * (0.82 + 0.36 * swell);
  float along = dot(lump, outward);
  vec3 across = lump - outward * along;
  float front = clamp(along, 0.0, 1.0);
  lump = outward * along * (1.0 + 2.0 * aLump.w * front) + across * (1.0 - aLump.w * (0.35 + 0.6 * front));

  float ending = uEndGrowth * smoothstep(0.45, 1.0, age);
  float size = aLump.x * mix(0.25, 1.0, grow) * (1.0 + ending) * step(0.0001, age);
  vec3 point = offset * mix(0.15, 1.0, grow) * (1.0 + max(ending, 0.0)) + lump * size;
  point.y += 0.3 * age * age * (1.0 - aLump.w);

  vPoint = point / (1.0 + max(ending, 0.0));
  vDirection = direction;
  vNormal = direction;
  vAge = age;
  vLumpSeed = aLump.z;
  vViewNormal = normalize(normalMatrix * direction);
  vec4 viewPosition = modelViewMatrix * vec4(point * uScale, 1.0);
  vViewDirection = normalize(-viewPosition.xyz);
  gl_Position = projectionMatrix * viewPosition;
}
