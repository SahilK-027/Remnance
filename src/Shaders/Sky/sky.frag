uniform vec3 uSkyColor;
uniform vec3 uHorizonColor;
uniform sampler2D uMoonTexture;
uniform float uTime;
uniform float uStarsDensity;
uniform float uStarsBrightness;
uniform float uStarsTwinkleSpeed;
uniform float uStarsTwinkleAmount;
uniform vec3 uStarsColor;
uniform float uStarsOpacity;

varying vec3 vDirection;
varying vec3 vWorldPosition;

#include "../Chunks/sunUniforms.glsl"
#include "../Chunks/sun.glsl"
#include "../Chunks/moon.glsl"
#include "./aurora.glsl"

float starHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

vec3 starCell(vec3 direction, out vec2 local) {
  vec3 magnitude = abs(direction);
  vec2 face;
  float faceId;
  if (magnitude.x >= magnitude.y && magnitude.x >= magnitude.z) {
    face = direction.zy / magnitude.x;
    faceId = direction.x > 0.0 ? 0.0 : 1.0;
  } else if (magnitude.y >= magnitude.z) {
    face = direction.xz / magnitude.y;
    faceId = direction.y > 0.0 ? 2.0 : 3.0;
  } else {
    face = direction.xy / magnitude.z;
    faceId = direction.z > 0.0 ? 4.0 : 5.0;
  }
  vec2 grid = atan(face) * (40.0 * uStarsDensity);
  local = fract(grid);
  return vec3(floor(grid), faceId);
}

vec3 stars(vec3 direction) {
  vec2 local;
  vec3 cell = starCell(direction, local);
  vec2 id = cell.xy + cell.z * 517.0;
  float seed = starHash(id);
  if (seed <= 0.65) return vec3(0.0);

  vec2 toStar = local - vec2(starHash(id * 1.1), starHash(id * 1.3));
  float distanceSq = dot(toStar, toStar);
  float size = (0.01 + starHash(id * 2.7) * 0.02) * uStarsDensity;
  float sizeSq = size * size;
  float core = exp(-distanceSq / (sizeSq * 0.2));
  float halo = exp(-distanceSq / (sizeSq * 3.0)) * 0.5;
  float spikeX = exp(-abs(toStar.x) / (size * 0.5)) * exp(-toStar.y * toStar.y / (sizeSq * 0.12));
  float spikeY = exp(-abs(toStar.y) / (size * 0.5)) * exp(-toStar.x * toStar.x / (sizeSq * 0.12));
  float star = core * 3.0 + halo + (spikeX + spikeY) * 0.4;

  float twinkle = sin(uTime * uStarsTwinkleSpeed + seed * 6.28) * 0.5 + 0.5;
  float twinkle2 = sin(uTime * uStarsTwinkleSpeed * 1.7 + seed * 3.14) * 0.5 + 0.5;
  float twinkleFactor = mix(1.0, twinkle * twinkle2 + 0.25, uStarsTwinkleAmount);

  float tint = starHash(id * 5.3);
  vec3 starTint = mix(vec3(0.75, 0.85, 1.0), mix(vec3(1.0, 1.0, 0.95), vec3(1.0, 0.88, 0.6), tint), tint);
  float horizonFade = smoothstep(0.05, 0.3, direction.y);
  float brightness = (1.5 + starHash(id * 3.1) * 2.5) * uStarsBrightness;
  return star * brightness * twinkleFactor * horizonFade * uStarsOpacity * uStarsColor * starTint;
}

void main() {
  vec3 viewDir = normalize(vWorldPosition - cameraPosition);
  vec3 color = mix(uHorizonColor, uSkyColor, smoothstep(-0.2, 0.5, viewDir.y));

  SunSample sun = sampleSun(viewDir, uSunDirection, uSunRadius, uSunGlowIntensity, uSunColor, uSunGlowColor, uHorizonColor, uSunVisible);
  color = mix(color, sun.target, sun.amount);
  color = mix(color, sun.discColor, sun.disc);

  vec3 starDirection = normalize(vDirection);
  if (uStarsOpacity > 0.0 && starDirection.y > 0.0) color += stars(starDirection);

  MoonSample moon = sampleMoon(viewDir);
  float discRadius = uMoonRadius * 0.00465;
  float disc = 1.0 - smoothstep(discRadius * 0.98, discRadius, moon.distance);
  disc *= moonTerminator(moon.disc.x, moon.disc.y, uMoonPhase, 0.1, 0.0);
  vec4 surface = texture2D(uMoonTexture, moon.disc * 0.5 + 0.5) * step(moon.distance, discRadius * 3.0);
  disc *= surface.a;
  color = addMoonGlow(color, moon);
  float visibility = smoothstep(-0.2, 0.1, uMoonDirection.y);
  vec3 surfaceColor = surface.rgb * mix(vec3(1.0), uMoonColor, uIsBloodMoon) * 0.5;
  color = mix(color, surfaceColor, disc * uMoonOpacity * visibility);

  if (uAuroraIntensity > 0.0 && viewDir.y > 0.0) {
    vec4 lights = smoothstep(0.0, 1.5, aurora(vec3(0.0, 0.0, -6.7), viewDir));
    lights *= smoothstep(0.0, 0.01, abs(viewDir.y)) * 0.1 + 0.9;
    color = color * (1.0 - lights.a) + lights.rgb;
  }

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
