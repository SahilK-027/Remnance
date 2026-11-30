#include <normal_fragment_begin>
vec2 reliefGradient = reliefSlope(vTrailWorld);
vec2 moundGradient = vec2(0.0);
if (uBumpStrength > 0.001) {
  float bumpStep = 0.6;
  float moundCenter = snowMound(vTrailWorld);
  moundGradient = vec2(snowMound(vTrailWorld + vec2(bumpStep, 0.0)) - moundCenter, snowMound(vTrailWorld + vec2(0.0, bumpStep)) - moundCenter) / bumpStep * uBumpStrength;
  moundGradient = clamp(moundGradient, vec2(-1.5), vec2(1.5));
}
normal = normalize(normal + vec3(-(reliefGradient.x * uNormalPush + moundGradient.x), 0.0, -(reliefGradient.y * uNormalPush + moundGradient.y)));
vec3 snowTangentNormal = texture2D(uSnowNormalMap, vTrailWorld * uSnowMapTiling).xyz * 2.0 - 1.0;
normal = normalize(normal + vec3(snowTangentNormal.x, 0.0, snowTangentNormal.y) * uSnowNormalStrength);
