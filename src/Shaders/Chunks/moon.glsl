uniform vec3 uMoonDirection;
uniform float uMoonRadius;
uniform float uMoonGlowSize;
uniform float uMoonGlowIntensity;
uniform vec3 uMoonGlowColor;
uniform float uMoonOpacity;
uniform float uMoonPhase; // 0 full, 0.5 new
uniform vec3 uMoonColor;
uniform float uIsBloodMoon;

struct MoonSample {
  vec2 disc;      // view direction in disc radii, tilted
  float distance; // angular distance from the moon centre
  float halo;
  float glow;
  float glowScale;
};

float moonTerminator(float x, float y, float phase, float softness, float margin) {
  float terminatorX = cos(phase * 6.28318530718) * (sqrt(max(0.0, 1.0 - y * y)) + margin);
  if (phase <= 0.5) return clamp(1.0 - smoothstep(-softness, softness, x - terminatorX), 0.0, 1.0);
  return clamp(smoothstep(-softness, softness, x + terminatorX), 0.0, 1.0);
}

MoonSample sampleMoon(vec3 viewDir) {
  MoonSample m;
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), uMoonDirection));
  vec3 up = normalize(cross(uMoonDirection, right));
  vec2 offset = vec2(dot(viewDir, right), dot(viewDir, up));
  float discRadius = uMoonRadius * 0.00465;
  m.distance = length(offset);

  vec2 disc = offset / discRadius;
  float tiltCos = cos(2.2);
  float tiltSin = sin(2.2);
  m.disc = vec2(disc.x * tiltCos - disc.y * tiltSin, disc.x * tiltSin + disc.y * tiltCos);

  float glowLength = length(m.disc);
  vec2 rim = glowLength > 1.0 ? m.disc / glowLength : m.disc;
  float glowMask = moonTerminator(rim.x, rim.y, uMoonPhase, 1.8, 1.8);
  float glowDistance = clamp((m.distance - discRadius) / (uMoonGlowSize * 0.01), 0.0, 1.0);
  m.glow = exp(-glowDistance * 8.0) * glowMask;
  m.halo = exp(-glowDistance * 3.0) * glowMask;

  float visibility = smoothstep(-0.2, 0.1, uMoonDirection.y);
  float lit = 0.5 + 0.5 * cos(uMoonPhase * 6.283185);
  m.glowScale = (0.2 + 0.8 * lit) * uMoonOpacity * visibility;
  return m;
}

vec3 addMoonGlow(vec3 color, MoonSample m) {
  color = mix(color, uMoonGlowColor, m.halo * uMoonGlowIntensity * 0.1 * m.glowScale);
  return mix(color, uMoonGlowColor, m.glow * uMoonGlowIntensity * 0.4 * m.glowScale);
}
