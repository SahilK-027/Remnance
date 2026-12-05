uniform float uTime;
uniform vec3 uColor;
uniform vec3 uEdge;
uniform float uBottom;
uniform float uHeight;
uniform float uGridScale;
uniform float uScrollSpeed;
uniform float uStrength;
uniform float uHitLife;
uniform float uRippleSpeed;
uniform vec4 uHits[HIT_SLOTS];
uniform float uBreak; // 0 whole, 1 crumbled away
varying vec3 vWorld;
varying vec3 vNormal;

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

void main() {
  vec3 normal = normalize(vNormal);
  if (abs(normal.y) > 0.7) discard;
  float y = vWorld.y - uBottom;
  float across = abs(normal.x) > abs(normal.z) ? vWorld.z : vWorld.x;
  vec3 hex = hexCell(vec2(across, y) / uGridScale);
  float edge = hex.x;
  float cellRandom = shrineHash(hex.yz);
  float crumble = shrineHash(hex.yz + 3.1) * 0.85 + clamp(y / uHeight, 0.0, 1.0) * 0.15;
  float crumbleEdge = uBreak * 1.25 - 0.12;
  if (uBreak > 0.0 && crumble < crumbleEdge) discard;
  float crumbleRim = smoothstep(0.16, 0.0, abs(crumble - crumbleEdge)) * step(0.001, uBreak);
  float line = smoothstep(0.455, 0.492, edge);
  float innerGlow = smoothstep(0.36, 0.492, edge);
  float halo = smoothstep(0.18, 0.492, edge);
  float breathe = 0.75 + 0.25 * sin(uTime * 2.2 + cellRandom * 6.2831);
  float surge = smoothstep(0.955, 1.0, sin(uTime * 0.9 + cellRandom * 40.0) * 0.5 + 0.5);
  float cellFill = (0.03 + surge * 0.3) * breathe;
  float band = fract(y * 0.3 - uTime * uScrollSpeed * 0.35);
  float pulse = smoothstep(0.0, 0.12, band) * smoothstep(0.35, 0.12, band);
  float capFade = smoothstep(0.0, 0.08, y / uHeight) * (1.0 - smoothstep(0.85, 1.0, y / uHeight));
  float edgeIntensity = line * (1.0 + pulse * 1.6) + innerGlow * 0.5 * breathe + halo * 0.16;
  float intensity = (cellFill + edgeIntensity) * capFade * uStrength;
  float ripple = 0.0;
  float flash = 0.0;
  for (int i = 0; i < HIT_SLOTS; i++) {
    float age = uTime - uHits[i].w;
    if (age < 0.0 || age > uHitLife) continue;
    float fade = 1.0 - age / uHitLife;
    float reach = distance(vWorld, uHits[i].xyz);
    ripple += smoothstep(0.8, 0.0, abs(reach - age * uRippleSpeed)) * fade * fade;
    flash += smoothstep(1.2, 0.0, reach) * fade * fade * fade;
  }
  ripple = min(ripple, 1.5);
  intensity += crumbleRim * 2.5 * capFade;
  intensity += (ripple * (line + innerGlow * 0.6 + 0.15) + flash * (0.6 + line)) * capFade;
  float heat = clamp(line * pulse * 0.6 + surge * 0.5 + ripple * 0.8 + flash + crumbleRim, 0.0, 1.0);
  gl_FragColor = vec4(mix(uColor, uEdge, heat) * intensity, 1.0);
  #include <colorspace_fragment>
}
