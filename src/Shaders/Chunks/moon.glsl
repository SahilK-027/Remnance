uniform vec3 uMoonDirection;
uniform float uMoonRadius;
uniform float uMoonGlowSize;
uniform float uMoonGlowIntensity;
uniform vec3 uMoonGlowColor;
uniform float uMoonOpacity;
uniform float uMoonPhase; // 0 full, 0.5 new
uniform vec3 uMoonColor;
uniform float uIsBloodMoon;
uniform float uMoonBrightness;
uniform float uMoonCloudShare; // cloud left over the lit disc

struct MoonSample {
  vec2 disc;      // view direction in disc radii, tilted
  float distance; // angular distance from the moon centre
  float halo;
  float glow;
  float glowScale;
};

float moonHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float moonNoise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float low = mix(moonHash(cell), moonHash(cell + vec2(1.0, 0.0)), f.x);
  float high = mix(moonHash(cell + vec2(0.0, 1.0)), moonHash(cell + vec2(1.0, 1.0)), f.x);
  return mix(low, high, f.y);
}

// x the hot rim, y the torn wisps, for a point in disc radii
vec2 bloodGlow(vec2 disc) {
  float radius = max(length(disc), 1.0);
  float away = radius - 1.0;
  float reach = 1.0 - smoothstep(1.4, 3.4, away);
  if (reach <= 0.0) return vec2(0.0);

  float drift = uTime * 0.02;
  float turn = away * 0.16;
  vec2 swirled = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * disc;
  vec2 warp = vec2(moonNoise(swirled * 1.1 + 3.7 + drift), moonNoise(swirled * 1.1 + 19.1 - drift)) - 0.5;
  warp += (vec2(moonNoise(swirled * 3.1 + 5.3), moonNoise(swirled * 3.1 + 27.9)) - 0.5) * 0.35;
  vec2 bent = swirled + warp * 0.9;
  vec2 ray = bent / max(length(bent), 0.001);
  float lobes = moonNoise(ray * 1.7 + 11.0 + drift * 0.5);
  float ridge = 1.0 - abs(moonNoise(ray * 4.2 + 7.0) * 2.0 - 1.0);
  float torn = moonNoise(bent * 1.9 + 41.0 - drift);

  float soft = away * mix(1.35, 0.8, torn) * mix(1.3, 0.85, lobes);
  float rim = 0.75 * exp(-soft * 3.2) + 0.3 * exp(-soft * soft * 1.3);
  float wisps = pow(smoothstep(0.35, 1.0, ridge), 2.0) * smoothstep(0.35, 0.7, lobes);
  wisps *= smoothstep(0.2, 0.7, torn) * exp(-away * 0.7) * reach;
  return vec2(rim * reach, wisps);
}

float moonTerminator(float x, float y, float phase, float softness, float margin) {
  float terminatorX = cos(phase * 6.28318530718) * (sqrt(max(0.0, 1.0 - y * y)) + margin);
  if (phase <= 0.5) return clamp(1.0 - smoothstep(-softness, softness, x - terminatorX), 0.0, 1.0);
  return clamp(smoothstep(-softness, softness, x + terminatorX), 0.0, 1.0);
}

MoonSample sampleMoon(vec3 viewDir) {
  MoonSample m;
  vec3 side = cross(vec3(0.0, 1.0, 0.0), uMoonDirection); // zero while the moon is down, it points straight down then
  vec3 right = dot(side, side) > 0.0 ? normalize(side) : vec3(1.0, 0.0, 0.0);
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

  if (uIsBloodMoon > 0.5) {
    vec2 blood = bloodGlow(disc);
    m.glow = blood.x;
    m.halo = blood.y;
  }

  float visibility = smoothstep(-0.2, 0.1, uMoonDirection.y);
  float lit = 0.5 + 0.5 * cos(uMoonPhase * 6.283185);
  m.glowScale = (0.2 + 0.8 * lit) * uMoonOpacity * visibility;
  return m;
}

float moonDisc(MoonSample m) {
  float discRadius = uMoonRadius * 0.00465;
  float disc = 1.0 - smoothstep(discRadius * 0.98, discRadius, m.distance);
  return disc * moonTerminator(m.disc.x, m.disc.y, uMoonPhase, 0.1, 0.0);
}

vec3 addMoonGlow(vec3 color, MoonSample m) {
  if (uIsBloodMoon > 0.5) {
    float heat = (m.glow * 0.64 + m.halo * 0.3) * uMoonGlowIntensity * m.glowScale;
    return mix(color, uMoonGlowColor, min(heat, 1.0));
  }
  color = mix(color, uMoonGlowColor, m.halo * uMoonGlowIntensity * 0.1 * m.glowScale);
  return mix(color, uMoonGlowColor, m.glow * uMoonGlowIntensity * 0.4 * m.glowScale);
}
