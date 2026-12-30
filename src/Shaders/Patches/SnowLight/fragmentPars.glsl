#include "../../Chunks/planeNoise.glsl"
uniform float uSnowWinter; // 0 to 1
float snowSun = 0.0; // how much of the sun gets here, 0 in shadow
vec3 snowSunDirection = vec3(0.0, 1.0, 0.0);
float snowFacing = 1.0;
varying vec2 vMound; // slope of the soft mounds, which only the light sees

float snowGlint(vec3 place, vec3 eye, float away) {
  vec2 cell = floor(place.xz * 5.0);
  if (planeHash(cell) > 0.14) return 0.0;
  vec2 random = vec2(planeHash(cell + 17.3), planeHash(cell + 41.7));
  vec2 spot = (cell + 0.2 + 0.6 * random) * 0.2;
  float size = max(0.011, away * 0.0011);
  float turn = sin(random.x * 40.0 + dot(eye, vec3(17.0, 23.0, 19.0)));
  return smoothstep(size, size * 0.3, length(place.xz - spot)) * smoothstep(0.55, 0.95, turn);
}

vec3 snowLight(vec3 lit, float snow, vec3 toEye) {
  vec3 sunColor = directionalLights[0].color;
  float day = smoothstep(-0.25, 0.05, (sunColor.r - sunColor.b) / max(sunColor.r, 0.001));
  float facing = 1.0 + (snowFacing - snowSunDirection.y - dot(vMound, snowSunDirection.xz)) / max(snowSunDirection.y, 0.5);
  float sun = snowSun * smoothstep(0.35, 1.0, facing);
  vec3 shade = mix(vec3(0.80, 0.88, 1.0), vec3(0.36, 0.55, 0.86), day);
  vec3 light = mix(vec3(0.95), vec3(0.95, 0.94, 0.925), day);
  vec3 tone = mix(shade, light, sun);
  tone += vec3(0.09, 0.045, 0.0) * day * sun * (1.0 - sun) * 4.0;
  vec3 colored = lit * mix(vec3(1.0), tone, snow);
  #if !defined(SNOW_ON_COVER) && !defined(SNOW_ON_GRASS)
    float away = length(toEye);
    if (away < 22.0 && sun * day > 0.4) colored += 3.0 * snow * sun * (1.0 - smoothstep(12.0, 22.0, away)) * snowGlint(cameraPosition - toEye, toEye / away, away);
  #endif
  return colored;
}
