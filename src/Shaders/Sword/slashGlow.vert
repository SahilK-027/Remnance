#include ./path.glsl;

attribute float aLayer; // 0 the wide glow, 1 the tight one, 2 the bright line

uniform float uFull; // 0 a thin slash, 1 the full one

varying float vLayer;
varying float vLine; // radius of the bright line

void main() {
  vec4 low = pathTexel(0);
  vec4 high = pathTexel(1);
  vec4 normal = pathTexel(2);
  vec4 more = pathTexel(3);
  float age = high.w;
  float strength = normal.w;
  float start = clamp(max(more.x, 0.0) / min(0.2 + age * 9.0, 2.3), 0.0, 1.0);
  float left = smoothstep(0.0, 0.45, more.y);
  float line = smoothstep(0.0, 0.8, start) * strength * strength * (1.0 - smoothstep(0.05, 0.72, age)) * (0.35 + 0.65 * left);
  vLine = 0.0005 + line * (1.0 - uFull) * 0.027;
  float ends = smoothstep(0.0, 0.9, start) * smoothstep(0.05, 0.9, strength) * (0.15 + 0.85 * left);
  float glow = (0.48 + 0.26 * uFull) * ends;
  float radius = aLayer > 1.5 ? vLine : glow * (aLayer > 0.5 ? 0.17 : 0.46);

  vec3 across = normalize(high.xyz - low.xyz);
  float angle = aAcross * PI * 2.0;
  vec3 outward = across * cos(angle) + normal.xyz * sin(angle);
  vec4 view = modelViewMatrix * vec4(mix(low.xyz, high.xyz, 0.92) + outward * radius, 1.0);
  vLayer = aLayer;
  vAcross = aAcross;
  vTrace = vec4(low.w, age, strength, more.x);
  vAhead = more.y;
  vNormal = normalMatrix * outward;
  vView = view.xyz;
  gl_Position = projectionMatrix * view;
}
