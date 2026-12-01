uniform float uProgress;

varying float vNoise;
varying vec3 vNormal;
varying vec3 vViewDirection;

const vec3 RED = vec3(1.0, 0.35, 0.07);
const vec3 ORANGE = vec3(1.0, 0.56, 0.3);
const vec3 CREAM = vec3(1.0, 0.9, 0.68);

void main() {
  float progress = uProgress;
  float depth = vNoise - (progress * 1.15 - 0.08);
  if (depth < 0.0) discard;

  float heat = 1.0 - smoothstep(0.0, 0.6, depth) * (0.35 + 0.65 * progress);
  vec3 color = mix(RED, ORANGE, smoothstep(0.2, 0.55, heat));
  color = mix(color, CREAM, smoothstep(0.8, 1.0, heat));
  color = mix(color, ORANGE, max(0.0, 1.0 - progress * 3.5));
  float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewDirection))), 2.0);
  color += RED * rim * 0.9 * (1.0 - progress);
  color = pow(color, vec3(2.2)) * 0.7;

  gl_FragColor = vec4(color, 0.96 * (1.0 - progress * progress * progress));
}
