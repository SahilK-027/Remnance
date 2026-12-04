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
    vec2 light = normalize(uGlitterDirection.xz + vec2(1e-5));
    vec2 toPoint = vWorldPosition.xz - cameraPosition.xz;
    float pointDistance = length(toPoint);
    float bearing = dot(toPoint / max(pointDistance, 1e-3), light);
    float column = smoothstep(uGlitterParams.y, 1.0, bearing);
    float reach = smoothstep(0.72, 0.97, max(dot(reflect(-viewDirection, vec3(0.0, 1.0, 0.0)), uGlitterDirection), 0.0));
    float envelope = column * reach * smoothstep(4.0, 16.0, pointDistance);
    if (envelope > 0.002) {
      float noise = textureGrad(uPerlinNoise, gGlitterUv + uWaterTime * vec2(0.5, 1.9), gGlitterDx, gGlitterDy).r * 0.6
                  + textureGrad(uPerlinNoise, gGlitterUv * 2.07 - uWaterTime * vec2(0.8, 1.3), gGlitterDx * 2.07, gGlitterDy * 2.07).g * 0.4;
      float threshold = mix(0.75, 0.55, envelope);
      float dash = smoothstep(threshold, threshold + uGlitterParams.z, noise);
      float footprint = max(length(gGlitterDx), length(gGlitterDy));
      dash *= 1.0 - smoothstep(0.05, 0.16, footprint);
      float far = envelope * envelope * smoothstep(30.0, 140.0, pointDistance) * uGlitterParams.w;
      #ifdef USE_FOG
      far *= 1.0 - fogDensify(max(pointDistance - fogStartDistance, 0.0) * uFogScatterCameraAtten, fogScatterDensity);
      #endif
      glitter = (dash * envelope + far) * uGlitterParams.x * gWaterMirror;
    }
  }

  outgoingLight = mix(outgoingLight, reflection, fresnel) + uGlitterColor * glitter;
  diffuseColor.a = clamp(mix(diffuseColor.a, 1.0, fresnel) + glitter, 0.0, 1.0);
}

#include <opaque_fragment>
