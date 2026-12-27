uniform float uPower;

varying vec3 vNormal;
varying vec3 vView;

#include ../Archery/paint.glsl;

const vec3 OUTER = vec3(0.3663, 0.0070, 0.0284);
const vec3 INNER = vec3(0.8550, 0.0176, 0.0578);
const vec3 HEART = vec3(1.0, 0.1620, 0.2159);

void main() {
  float middle = max(0.0, -dot(normalize(vNormal), normalize(vView)));
  float glow = middle * middle;
  float power = (glow * glow * 0.08 + glow * glow * glow * glow * 0.14) * uPower;
  vec3 color = mix(mix(OUTER, INNER, min(glow / 0.6, 1.0)), HEART, clamp((glow - 0.6) / 0.4, 0.0, 1.0));
  gl_FragColor = paintOutput(vec3(0.0), 0.0, color * power);
}
