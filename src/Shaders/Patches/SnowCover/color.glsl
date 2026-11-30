#include <color_fragment>
float snowAlpha = smoothstep(0.02, 0.35, vSnowCover);
snowAlpha *= 1.0 - smoothstep(0.78, 0.97, length(vTrailLocal) / uTrailHalf);
snowAlpha *= smoothstep(uWaterLevel - 0.2, uWaterLevel + 0.1, vTrailHeight);
snowAlpha *= uSnowOpacity;
if (uDebugPatch < 0.5 && snowAlpha < 0.01) discard;

float pressed = smoothstep(0.1, 0.8, clamp(trailAt(vTrailWorld), 0.0, 1.0));
vec3 snowColor = mix(uSnowColor, uSnowColor * uTrailDarkness * uTrailTint, pressed);
vec2 snowUv = vTrailWorld * uSnowMapTiling;
snowColor *= texture2D(uSnowMap, snowUv).rgb;
snowColor *= mix(1.0, texture2D(uSnowAoMap, snowUv).r, uSnowAoStrength);
diffuseColor.rgb = snowColor;
diffuseColor.a = snowAlpha;

if (uDebugPatch > 0.5) {
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.5, 1.0), 0.35);
  diffuseColor.a = max(diffuseColor.a, 0.15);
}
