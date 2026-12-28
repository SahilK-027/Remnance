attribute vec4 aSpot; // x, z, yaw, strength; hidden at strength 0
attribute vec4 aHull; // half width, half length, line width, reach of the rings
attribute vec3 aRings; // count, seed, half width of the waist, 0 for a plain outline
attribute vec2 aSpan; // only rings born in between show
attribute mat4 aArms; // elbow and hand of the arm each ring was born with, last the arm now; zero without arms

varying vec2 vPoint;
varying float vStrength;
varying vec4 vHull;
varying vec3 vRings;
varying vec2 vSpan;
varying mat4 vArms;

#include <common>
#include <fog_pars_vertex>
#include "./foamPlace.glsl"

void main() {
  float slim = step(aHull.x * 2.6, aHull.y) * step(aRings.z, 0.0);
  float armSpan = max(aArms[3].z, aArms[3].w) * 0.8;
  vPoint = position.xz * (aHull.xy + aHull.w * mix(1.0, 1.2, slim) + armSpan);
  vStrength = aSpot.w;
  vHull = aHull;
  vRings = aRings;
  vSpan = aSpan;
  vArms = aArms;
  float sine = sin(aSpot.z);
  float cosine = cos(aSpot.z);
  vec2 turned = vec2(cosine * vPoint.x + sine * vPoint.y, cosine * vPoint.y - sine * vPoint.x);
  vec4 mvPosition = foamPlace(aSpot.xy + turned);
  gl_Position = step(0.01, aSpot.w) * projectionMatrix * mvPosition;

  #include <fog_vertex>
}
