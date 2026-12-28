attribute vec4 aPlace; // x, z, yaw, half size
attribute vec4 aLife; // birth, duration, kind, seed
attribute vec4 aForm; // start radius, speed, stroke width, half angle of the arc

uniform float uFoamTime;

varying vec2 vPoint;
varying vec4 vForm;
varying vec4 vLife; // age 0 to 1, kind, seed, duration

#include <common>
#include <fog_pars_vertex>
#include "./foamPlace.glsl"

void main() {
  float age = (uFoamTime - aLife.x) / aLife.y;
  float shown = step(0.0, age) * step(age, 1.0);
  vPoint = position.xz * aPlace.w;
  vForm = aForm;
  vLife = vec4(clamp(age, 0.0, 1.0), aLife.z, aLife.w, aLife.y);
  float sine = sin(aPlace.z);
  float cosine = cos(aPlace.z);
  vec2 turned = vec2(cosine * vPoint.x + sine * vPoint.y, cosine * vPoint.y - sine * vPoint.x);
  vec4 mvPosition = foamPlace(aPlace.xy + turned);
  gl_Position = shown * projectionMatrix * mvPosition;

  #include <fog_vertex>
}
