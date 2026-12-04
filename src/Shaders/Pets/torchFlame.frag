uniform float uTime, uSeed, uFade;
uniform vec3 uBody, uCore;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; }
  return v;
}

void main() {
  vec2 u = vec2(vUv.x - 0.5, vUv.y);
  vec2 p = vec2(u.x * 1.7, u.y * 2.3);
  float t = uTime * 1.5 + uSeed;

  p.y /= 1.0 + 0.10 * sin(t * 7.0) + 0.06 * sin(t * 13.0 + 2.0);
  p.x -= p.y * p.y * (0.16 * sin(t * 2.4) + 0.08 * sin(t * 5.7 + 1.3));

  float n  = fbm(vec2(p.x * 5.0,        p.y * 3.5 - t * 2.6));
  float n2 = fbm(vec2(p.x * 9.0 + 4.7,  p.y * 6.0 - t * 4.4));
  p.x += ((n - 0.5) * 0.50 + (n2 - 0.5) * 0.22) * smoothstep(0.0, 0.8, p.y);

  float y = p.y;
  float w = max(0.44 * pow(max(1.0 - y, 0.0), 0.85) * sqrt(smoothstep(0.0, 0.2, y)), 1e-3);
  float d = abs(p.x) / w;

  float heat = (1.0 - d) * (1.0 - 0.5 * y) + (n2 - 0.5) * 0.5 * y;
  heat *= smoothstep(0.0, 0.05, y);
  float a = smoothstep(0.05, 0.16, heat) * (1.0 - smoothstep(0.92, 1.0, y));

  vec3 col = uBody * 0.8;
  col = mix(col, uBody, smoothstep(0.14, 0.20, heat));
  col = mix(col, mix(uBody, uCore, 0.7), smoothstep(0.26, 0.32, heat));
  col = mix(col, uCore, smoothstep(0.46, 0.52, heat));

  float sp = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float h1 = hash(vec2(fi, 3.7));
    float h2 = hash(vec2(fi * 3.1, 7.7));
    float life = fract(t * (0.16 + 0.12 * h1) + h2);
    vec2 c = vec2((h1 - 0.5) * 0.24 + 0.06 * sin(t * 2.6 + fi * 2.0) * life,
                  0.10 + life * 0.88);
    float r = 0.013 * (1.0 - life * 0.65);
    sp = max(sp, (1.0 - smoothstep(r * 0.55, r, length(u - c))) * (1.0 - life));
  }
  vec3 sparkCol = mix(uBody, uCore, 0.3);

  float alpha = max(a, sp);
  if (alpha < 0.01) discard;
  col = mix(sparkCol, col, step(sp, a));
  gl_FragColor = vec4(col, alpha * uFade);
}
