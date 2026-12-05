uniform float uTime;
uniform vec3 uBody;
uniform vec3 uCore;
varying vec2 vUv;
varying float vSeed;

float flameFbm(vec2 point) {
  float sum = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 3; i++) {
    sum += amplitude * shrineNoise(point);
    point = point * 2.07 + 11.3;
    amplitude *= 0.5;
  }
  return sum;
}

void main() {
  vec2 uv = vec2(vUv.x - 0.5, vUv.y);
  float time = uTime * 1.15 + vSeed;
  uv.x += 0.06 * sin(time * 2.1 + uv.y * 3.0) * uv.y;
  float wide = flameFbm(vec2(uv.x * 3.2, uv.y * 2.0 - time * 2.0));
  float fine = flameFbm(vec2(uv.x * 6.5 + 13.1, uv.y * 4.5 - time * 3.8));
  uv.x += ((wide - 0.5) + (fine - 0.5) * 0.6) * 0.45 * smoothstep(0.02, 0.7, uv.y);
  float width = max(0.42 * (1.0 - uv.y * 0.85) * smoothstep(-0.08, 0.18, uv.y), 1e-3);
  float distance = abs(uv.x) / width;
  float body = 1.0 - smoothstep(0.5, 1.0, distance);
  body *= smoothstep(0.0, 0.05, uv.y);
  body *= 1.0 - smoothstep(0.42, 0.9, uv.y + (fine - 0.5) * 0.75);
  float lick = smoothstep(0.68, 0.88, fine)
    * smoothstep(0.3, 0.5, uv.y) * (1.0 - smoothstep(0.8, 1.1, uv.y))
    * (1.0 - smoothstep(0.7, 1.5, distance));
  float alpha = smoothstep(0.12, 0.35, clamp(body + lick, 0.0, 1.0));
  if (alpha < 0.01) discard;
  float core = pow((1.0 - smoothstep(0.0, 0.55, distance)) * (1.0 - smoothstep(0.05, 0.6, uv.y)), 1.4);
  float swirl = flameFbm(vec2(uv.x * 4.0, uv.y * 3.0 - time * 1.2));
  float heat = clamp((1.0 - distance) * (1.0 - smoothstep(0.0, 0.9, uv.y)) + core * 0.8 + (swirl - 0.5) * 0.4, 0.0, 1.0);
  vec3 color = uBody * 0.55;
  color = mix(color, uBody * 1.2, smoothstep(0.24, 0.3, heat));
  color = mix(color, mix(uBody, uCore, 0.65) * 1.3, smoothstep(0.48, 0.54, heat));
  color = mix(color, uCore * 1.35, smoothstep(0.7, 0.76, heat));
  float holes = smoothstep(0.56, 0.63, flameFbm(vec2(uv.x * 5.0 + 31.7, uv.y * 4.0 - time * 1.7)));
  color = mix(color, uBody * 0.3, holes * smoothstep(0.55, 0.65, heat) * 0.85);
  gl_FragColor = vec4(color, alpha * 0.95);
  #include <colorspace_fragment>
}
