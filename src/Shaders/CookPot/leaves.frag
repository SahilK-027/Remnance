uniform float uTime; // time since the burst
uniform float uLength; // time until the last leaf is gone
uniform vec2 uSize; // card size in scene units
uniform vec3 uGreen;
uniform vec3 uGold;
uniform vec3 uRust;
uniform vec3 uGlint;
varying vec2 vUv;

const int LEAVES = 11;
const int GLINTS = 6;

vec4 over(vec4 below, vec3 color, float alpha) {
  float total = alpha + below.a * (1.0 - alpha);
  return vec4(mix(below.rgb * below.a, color, alpha) / max(total, 0.001), total);
}

void main() {
  vec2 point = (vUv - 0.5) * uSize;
  float pixel = max(fwidth(point.x), 0.001);
  vec4 result = vec4(0.0);
  for (int i = 0; i < LEAVES; i++) {
    float index = float(i);
    float chance = planeHash(vec2(index, 4.0));
    float other = planeHash(vec2(index, 9.0));
    float life = clamp((uTime - chance * 0.3) / (uLength - 0.35 - other * 0.5), 0.0, 1.0);
    float rise = 1.0 - pow(1.0 - life, 2.2);
    float turn = index * 2.4 + rise * (2.6 + other * 1.4);
    vec2 centre = vec2(cos(turn) * mix(0.25, 1.35, rise), mix(-0.55, 0.35 + chance * 0.75, rise) + sin(turn) * 0.22);
    float spin = index * 1.7 + uTime * (2.0 + other * 2.0);
    vec2 offset = point - centre;
    offset = vec2(offset.x * cos(spin) + offset.y * sin(spin), offset.y * cos(spin) - offset.x * sin(spin));
    float size = (0.095 + chance * 0.055) * smoothstep(0.0, 0.1, life);
    float along = offset.x / max(size, 0.001);
    float flip = 0.35 + 0.65 * abs(cos(uTime * (2.4 + other * 2.0) + index));
    float belly = (1.0 - along * along) * (0.44 - along * 0.16) * flip;
    float inside = (belly - abs(offset.y) / max(size, 0.001)) * size;
    float leaf = smoothstep(0.0, pixel * 1.5, inside) * step(abs(along), 1.0) * (1.0 - smoothstep(0.72, 1.0, life));
    vec3 color = mix(uGreen, uGold, smoothstep(0.25, 0.55, other));
    color = mix(color, uRust, smoothstep(0.68, 0.8, other));
    color *= 0.72 + 0.38 * step(0.0, offset.y) + 0.2 * along;
    result = over(result, color, leaf);
  }
  for (int i = 0; i < GLINTS; i++) {
    float index = float(i);
    float chance = planeHash(vec2(index, 21.0));
    float beat = fract(uTime * 0.75 + chance);
    float cycle = floor(uTime * 0.75 + chance);
    vec2 centre = vec2(planeHash(vec2(index, cycle + 2.0)) - 0.5, planeHash(vec2(index, cycle + 6.0)) - 0.42) * vec2(2.5, 1.8);
    float size = (0.06 + chance * 0.05) * sin(beat * 3.1416);
    vec2 reach = pow(abs(point - centre) / max(size, 0.001), vec2(0.5));
    float shape = 1.0 - reach.x - reach.y;
    float glint = smoothstep(0.0, max(fwidth(shape), 0.01) * 1.4, shape);
    glint *= smoothstep(0.1, 0.3, uTime) * (1.0 - smoothstep(uLength - 0.7, uLength, uTime));
    result = over(result, uGlint, glint);
  }
  if (result.a < 0.01) discard;
  gl_FragColor = result;
  #include <colorspace_fragment>
}
