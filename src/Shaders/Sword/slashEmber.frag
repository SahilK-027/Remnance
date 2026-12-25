varying float vAge;
varying float vShown;
varying vec2 vHeading;
varying vec2 vStretch;

#include ../Archery/paint.glsl;

const float GLOW = 3.8;
const vec3 SHINE = vec3(0.8069, 0.0116, 0.0395);

vec3 emberColor(float age) {
  if (age < 0.18) return vec3(1.0, 0.1746, 0.1384);
  if (age < 0.42) return vec3(0.9560, 0.0685, 0.0802);
  if (age < 0.7) return vec3(0.7157, 0.0194, 0.0513);
  if (age < 0.88) return vec3(0.3663, 0.0070, 0.0284);
  return vec3(0.1329, 0.0048, 0.0252);
}

void main() {
  if (vShown <= 0.01) discard;
  float reach = max(GLOW * vStretch.y, vStretch.x);
  vec2 point = (gl_PointCoord - 0.5) * 2.0 * reach;
  vec2 turned = vec2(dot(point, vHeading), dot(point, vec2(-vHeading.y, vHeading.x)));
  float ember = length(turned / vec2(vStretch.x, 1.0));
  float cover = 1.0 - smoothstep(0.85, 1.1, ember);
  cover *= vShown;
  float around = length(turned / vec2(GLOW * vStretch.y, GLOW));
  float middle = sqrt(max(0.0, 1.0 - around * around));
  float glow = middle * middle * middle * (1.0 - vAge) * 0.55;
  if (cover + glow < 0.004) discard;
  gl_FragColor = vec4(paintColor(emberColor(vAge)) * cover + SHINE * glow / PAINT_EXPOSURE, cover);
}
