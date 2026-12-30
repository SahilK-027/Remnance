uniform vec3 uCloudsColor;
uniform float uTime;
uniform float uCloudCoverage; // 0 clear, 1 overcast
uniform float uCloudScale;
uniform float uCloudSpeed;
uniform vec2 uCloudDrift; // integrated wind drift, noise units
uniform float uCloudFloor; // view dir y below which the sky stays clear
uniform sampler2D uCloudNoise; // r 5 octave fbm, g 3 octave fbm, tiling
uniform float uCloudNoiseTile; // noise units the texture repeats over
uniform vec3 uSkyColor;
uniform vec3 uHorizonColor;

varying vec3 vDirection;
varying vec3 vWorldPosition;

#include "../Chunks/sunUniforms.glsl"
#include "../Chunks/sun.glsl"
#include "../Chunks/moon.glsl"

float fbm5(vec2 p) {
  return texture2D(uCloudNoise, p / uCloudNoiseTile).r;
}

float fbm3(vec2 p) {
  return texture2D(uCloudNoise, p / uCloudNoiseTile).g;
}

void main() {
  vec3 direction = normalize(vDirection);
  float horizonFade = smoothstep(uCloudFloor, uCloudFloor + 0.18, direction.y);
  if (horizonFade <= 0.002) discard;

  vec2 cloudUv = direction.xz / (direction.y * 0.85 + 0.22);
  float time = uTime * uCloudSpeed;
  vec2 p = cloudUv * (1.15 * uCloudScale) - uCloudDrift;
  vec2 warp = vec2(fbm3(p * 0.5 + time * 0.002), fbm3(p * 0.5 - time * 0.002 + 17.3));
  vec2 q = p + (warp - 0.5) * 0.9;
  float f = fbm5(q);

  float coverage = clamp(uCloudCoverage, 0.0, 1.0);
  float cover = mix(0.70, 0.34, coverage);
  float edgeSoft = mix(0.18, 0.38, coverage);
  float density = smoothstep(cover, cover + edgeSoft, f);
  density = 1.0 - pow(1.0 - density, 1.8);
  float core = smoothstep(cover + 0.10, cover + edgeSoft + 0.18, f);
  float alpha = density * horizonFade * (0.85 + 0.15 * core);
  if (alpha <= 0.01) discard;

  vec3 viewDir = normalize(vWorldPosition - cameraPosition);
  vec3 background = mix(uHorizonColor, uSkyColor, smoothstep(-0.2, 0.5, viewDir.y));
  SunSample sun = sampleSun(viewDir, uSunDirection, uSunRadius, uSunGlowIntensity, uSunColor, uSunGlowColor, uHorizonColor, uSunVisible);
  background = mix(background, sun.target, sun.amount);
  MoonSample moon = sampleMoon(viewDir);
  background = addMoonGlow(background, moon);
  alpha *= mix(1.0, uMoonCloudShare, moonDisc(moon) * uMoonOpacity);

  vec2 radial = normalize(cloudUv + vec2(1e-4));
  float shadeSample = fbm5(q - radial * 0.16);
  float light = smoothstep(0.1, 0.9, clamp((f - shadeSample) * 3.5 + 0.5, 0.0, 1.0));
  light = mix(light, 0.5, coverage * 0.55);

  vec3 shadowColor = mix(uCloudsColor * 0.62, uSkyColor, 0.35);
  vec3 cloudColor = mix(shadowColor, uCloudsColor, light);
  cloudColor = mix(cloudColor, mix(background, uCloudsColor, 0.5), (1.0 - core) * 0.3);

  float moonProximity = exp(-clamp(moon.distance / (uMoonGlowSize * 0.01), 0.0, 1.0) * 5.0);
  moonProximity = mix(moonProximity, max(moon.glow, moon.halo) * 0.6, uIsBloodMoon);
  float moonLight = moonProximity * moon.glowScale * uMoonGlowIntensity;
  cloudColor *= 1.0 + moonLight * 0.5;
  cloudColor = mix(cloudColor, uMoonGlowColor, moonLight * (0.2 + 0.4 * (1.0 - core)));

  if (sun.backlit > 0.01) {
    float thin = 1.0 - clamp(alpha, 0.0, 1.0) * 0.6;
    vec3 rim = mix(uSunGlowColor, vec3(1.0, 0.95, 0.85), 0.4);
    cloudColor = mix(cloudColor, uSunGlowColor, min(sun.backlit, 1.0) * 0.5);
    cloudColor += rim * sun.backlit * thin * 0.6 * uSunGlowIntensity;
  }

  gl_FragColor = vec4(mix(background, cloudColor, alpha), alpha);
}
