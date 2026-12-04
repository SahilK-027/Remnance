uniform float uTime;
uniform float uFadeNear;
uniform float uFadeFar;
uniform float uGridScale;
uniform float uScrollSpeed;
uniform float uTop;
uniform float uRevealAll;
uniform float uWaterSink;
uniform float uHitLife;
uniform float uStrength; // 1 in the main pass, dimmed in the reflection
uniform float uGlowHeight; // world y the glow fades out by
uniform vec3 uFocus;
uniform vec3 uColor;
uniform vec3 uColorHot;
uniform vec4 uHits[HIT_SLOTS]; // xyz impact point, w time it landed

varying vec3 vWorldPosition;
varying float vU;

vec3 hexCell(vec2 p) {
  const vec2 lattice = vec2(1.0, 1.7320508);
  vec2 a = mod(p, lattice) - lattice * 0.5;
  vec2 b = mod(p - lattice * 0.5, lattice) - lattice * 0.5;
  vec2 g = dot(a, a) < dot(b, b) ? a : b;
  vec2 center = p - g;
  g = abs(g);
  float edge = max(dot(g, vec2(0.5, 0.8660254)), g.x);
  return vec3(edge, center);
}

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

void main() {
  float d = distance(vWorldPosition, uFocus);
  float reveal = 1.0 - smoothstep(uFadeNear, uFadeFar, d);
  reveal = max(reveal, uRevealAll);

  float hitRipple = 0.0;
  float hitFlash = 0.0;
  for (int i = 0; i < HIT_SLOTS; i++) {
    float age = uTime - uHits[i].w;
    if (age < 0.0 || age > uHitLife) continue;
    float fade = 1.0 - age / uHitLife;
    float hitDistance = distance(vWorldPosition, uHits[i].xyz);
    hitRipple += smoothstep(0.9, 0.0, abs(hitDistance - age * 9.0)) * fade * fade;
    hitFlash += smoothstep(1.4, 0.0, hitDistance) * fade * fade * fade;
  }
  hitRipple = min(hitRipple, 1.5);
  reveal = max(reveal, min(1.0, hitRipple + hitFlash));
  if (reveal < 0.005) discard;

  vec3 hex = hexCell(vec2(vU, vWorldPosition.y) / uGridScale);
  float edge = hex.x;
  float cellRandom = hash21(hex.yz);

  float cellOn = smoothstep(cellRandom, cellRandom + 0.25, reveal * 1.25);
  if (cellOn < 0.01) discard;

  float line = smoothstep(0.455, 0.492, edge);
  float innerGlow = smoothstep(0.36, 0.492, edge);
  float halo = smoothstep(0.18, 0.492, edge);

  float breathe = 0.75 + 0.25 * sin(uTime * 2.2 + cellRandom * 6.2831);
  float surge = smoothstep(0.955, 1.0, sin(uTime * 0.9 + cellRandom * 40.0) * 0.5 + 0.5);
  float cellFill = (0.03 + surge * 0.3) * breathe;

  float band = fract(vWorldPosition.y * 0.05 - uTime * uScrollSpeed * 0.35);
  float pulse = smoothstep(0.0, 0.12, band) * smoothstep(0.35, 0.12, band);

  float contact = 1.0 - smoothstep(0.0, uFadeNear * 2.5, d);
  float ripple = sin(d * 2.4 - uTime * 5.0) * 0.5 + 0.5;
  ripple = pow(ripple, 4.0) * contact;

  float igniting = cellOn * (1.0 - cellOn) * 4.0;

  float capFade = 1.0 - smoothstep(0.75, 1.0, vWorldPosition.y / uTop);
  capFade *= smoothstep(uWaterSink - 4.5, uWaterSink, vWorldPosition.y);
  capFade *= (1.0 - smoothstep(uGlowHeight * 0.5, uGlowHeight, vWorldPosition.y)) * uStrength;

  float edgeIntensity = line * (1.0 + pulse * 1.6 + contact * 1.4 + ripple * 1.2 + hitRipple * 2.2)
                      + innerGlow * (0.5 * breathe + igniting * 0.8 + hitFlash)
                      + halo * (0.16 + ripple * 0.3 + hitRipple * 0.4);
  float intensity = (cellFill + edgeIntensity + igniting * 0.5 + hitFlash * 1.6) * cellOn * capFade;

  float heat = clamp(
    line * (pulse + contact + hitRipple) * 0.6 + surge * 0.5 + igniting + hitFlash,
    0.0,
    1.0
  );
  vec3 color = mix(uColor, uColorHot, heat) * intensity;
  gl_FragColor = vec4(color, intensity * reveal);
}
