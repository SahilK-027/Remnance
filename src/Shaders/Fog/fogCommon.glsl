#ifdef USE_FOG
uniform vec3 fogColor;
uniform float fogScatterDensity; // haze colour added
uniform float fogExtinctionDensity; // surface colour removed
uniform float fogScatterFalloff; // 1/m, scatter thinning with height
uniform float fogExtinctionFalloff; // 1/m
uniform float fogStartDistance; // m, clear radius around the camera
uniform float fogCeiling; // m, fog gone above this world height
uniform float fogCeilingFade; // m, band below the ceiling where it fades
uniform vec3 uFogSunDirection;
uniform vec3 uFogInscatterColor; // sun side glow, collapses to fog colour at night
uniform float fogInscatterStrength;
uniform vec3 uFogSkyColor;
uniform vec3 uFogHorizonColor;
uniform float uFogSkyMatch; // 0 flat fog colour, 1 sky gradient behind the point
uniform float uFogAirDensity; // 1/m, distance only aerial depth
uniform float uFogAirStart; // m
uniform float uFogAirMax; // 0 to 1, blend toward the sky horizon colour
uniform float uFogLuminance; // haze brightening with density and at the horizon band
uniform float uFogMilk; // whitening of mid distance haze away from the sun
uniform float uFogMax; // 0 to 1, densest the height fog gets so far shapes keep a silhouette
uniform float uFogCeilingRay; // 0 ceiling fade by point height, 1 by mid ray height
#endif

uniform float uFogScatterCameraAtten; // exp(-camera y * scatter falloff), per frame
uniform float uFogExtinctionCameraAtten; // exp(-camera y * extinction falloff)

float fogBaseIntegral(vec3 direction, float travel, float falloff, float cameraAtten) {
  float base = travel * cameraAtten;
  if (abs(direction.y) > 0.0001) {
    float t = falloff * direction.y;
    base = base * (1.0 - exp(-t)) / t;
  }
  return base;
}

float fogDensify(float base, float density) {
  float amount = 1.0 - exp(-base * density);
  return saturate(amount * amount);
}

#ifdef USE_FOG
void fogTerms(vec3 worldPosition, out vec4 fogA, out vec4 fogB) {
  fogA = vec4(0.0);
  fogB = vec4(0.0);
  vec3 direction = worldPosition - cameraPosition;
  float depth = length(direction);
  float travel = depth - fogStartDistance;
  float ceilingHeight = mix(worldPosition.y, (worldPosition.y + cameraPosition.y) * 0.5, uFogCeilingRay);
  float ceilingFade = 1.0 - smoothstep(fogCeiling - max(fogCeilingFade, 0.001), fogCeiling, ceilingHeight);

  if (travel > 0.0 && ceilingFade > 0.001) {
    float scatterBase = fogBaseIntegral(direction, travel, fogScatterFalloff, uFogScatterCameraAtten);
    float extinctionBase = fogExtinctionFalloff == fogScatterFalloff
      ? scatterBase
      : fogBaseIntegral(direction, travel, fogExtinctionFalloff, uFogExtinctionCameraAtten);
    float scatter = fogDensify(scatterBase, fogScatterDensity) * ceilingFade * uFogMax;
    float extinction = fogDensify(extinctionBase, fogExtinctionDensity) * ceilingFade * uFogMax;

    vec3 viewDir = direction / depth;
    float sunCos = max(dot(viewDir, uFogSunDirection), 0.0);
    float sunCos2 = sunCos * sunCos;
    float glow = min((sunCos2 * sunCos2 * sunCos2 + 0.2 * sunCos2 * sunCos) * fogInscatterStrength, 1.0);

    vec3 skyColor = mix(uFogHorizonColor, uFogSkyColor, smoothstep(-0.2, 0.5, viewDir.y - 0.04));
    float far = smoothstep(0.0, 0.7, scatter);
    vec3 tint = mix(fogColor, skyColor, far * uFogSkyMatch);
    float height = smoothstep(0.0, max(fogCeiling, 1.0), worldPosition.y);
    tint = mix(tint, mix(tint, uFogHorizonColor, 0.4), height * 0.5);
    float band = 1.0 - smoothstep(0.0, 0.22, abs(viewDir.y));
    float lift = uFogLuminance * (0.35 * scatter + 0.65 * band * far);
    tint += tint * lift + uFogHorizonColor * lift * 0.1;
    tint = mix(tint, uFogInscatterColor, glow);

    float tintLuminance = dot(tint, vec3(0.2126, 0.7152, 0.0722));
    float milk = uFogMilk * (1.0 - glow) * (1.0 - far * uFogSkyMatch);
    tint = mix(tint, vec3(tintLuminance), milk);
    fogA = vec4(tint * scatter, extinction);
  }

  float airTravel = depth - uFogAirStart;
  if (airTravel > 0.0 && uFogAirDensity > 0.0) {
    vec3 airDir = direction / depth;
    float air = 1.0 - exp(-airTravel * uFogAirDensity);
    air = air * air * (3.0 - 2.0 * air) * uFogAirMax;
    vec3 airColor = mix(uFogHorizonColor, uFogSkyColor, smoothstep(-0.2, 0.5, airDir.y - 0.04));
    fogB = vec4(mix(airColor, fogColor, 0.4), air);
  }
}
#endif
