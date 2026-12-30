#ifdef SEA
outgoingLight = mix(outgoingLight, diffuseColor.rgb * flatLight(1.0, vec3(1.0)), seaFlag);
#endif
if (gWaterMirror > 0.001) {
  vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
  vec3 flatNormal = normalize(vec3(-gWaterSlope.x * 0.12, 1.0, -gWaterSlope.y * 0.12));
  float fresnel = pow(1.0 - clamp(dot(viewDirection, flatNormal), 0.0, 1.0), uReflectionParams.y);
  fresnel = mix(uReflectionParams.z, 1.0, fresnel) * uReflectionParams.x * gWaterMirror;

  vec3 rippleNormal = normalize(vec3(-gWaterSlope.x, 1.0, -gWaterSlope.y));
  vec3 reflected = reflect(-viewDirection, rippleNormal);
  vec3 reflection = mix(uReflectionHorizonColor, uReflectionSkyColor, smoothstep(0.0, 0.6, reflected.y));
  if (uReflectionValid > 0.5) {
    vec2 mirrorUv = vReflectionCoord.xy / max(vReflectionCoord.w, 1e-4)
                  + gWaterSlope * uReflectionParams.w * vec2(1.0, 1.8);
    reflection = sampleReflectionSmooth(clamp(mirrorUv, 0.002, 0.998));
  }

  float glitter = 0.0;
  if (uGlitterParams.x > 0.001) {
    vec3 between = viewDirection + uGlitterDirection;
    vec2 lean = between.xz / max(between.y, 0.02);
    vec2 path = viewDirection.xz / max(length(viewDirection.xz), 0.001);
    float along = dot(lean, path);
    float across = lean.x * path.y - lean.y * path.x;
    float taper = 1.0 + along * along * GLITTER_TAPER;
    float share = exp(-along * along * uGlitterParams.z - across * across * uGlitterParams.w * taper);
    if (share > 0.012) {
      vec2 bent = gGlitterUv + gWaterSlope * 0.15;
      float noise = textureGrad(uPerlinNoise, GLITTER_WIDE * bent + uWaterTime * vec2(0.31, 0.83), GLITTER_WIDE * gGlitterDx, GLITTER_WIDE * gGlitterDy).r * 0.55
                  + textureGrad(uPerlinNoise, GLITTER_FINE * bent - uWaterTime * vec2(0.47, 1.21), GLITTER_FINE * gGlitterDx, GLITTER_FINE * gGlitterDy).g * 0.45;
      float threshold = mix(0.80, 0.545 + 0.05 * uGlitterDirection.y, sqrt(share));
      float dash = smoothstep(threshold, threshold + uGlitterParams.y, noise);
      float far = smoothstep(0.06, 0.40, max(length(gGlitterDx), length(gGlitterDy)));
      dash = mix(dash * smoothstep(0.012, 0.10, share), share * 0.30, far);
      #ifdef USE_FOG
      float pointDistance = length(vWorldPosition.xz - cameraPosition.xz);
      dash *= 1.0 - fogDensify(max(pointDistance - fogStartDistance, 0.0) * uFogScatterCameraAtten, fogScatterDensity) * far;
      #endif
      glitter = dash * uGlitterParams.x * gWaterMirror * gWaterMirror;
    }
  }

  outgoingLight = mix(outgoingLight, reflection, fresnel) + uGlitterColor * glitter;
  diffuseColor.a = clamp(mix(diffuseColor.a, 1.0, fresnel) + glitter, 0.0, 1.0);
}

#include <opaque_fragment>
