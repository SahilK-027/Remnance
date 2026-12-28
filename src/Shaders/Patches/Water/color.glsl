float terrainHeight = texture2D(uHeightMap, vHeightUv).r;
float depthBelowWater = uWaterLevel - terrainHeight;
bool effectsOn = depthBelowWater > 0.0;
float columnDepth = max(uWaterLevel - uSeaFloor, 0.001);
float waterDepth = clamp(depthBelowWater / columnDepth, 0.0, 1.0);

float depthGradient = smoothstep(0.0, max(uColorDepthMax, 0.001), depthBelowWater);
vec3 baseWaterColor = mix(uWaterColor, uWaterColorDeep, depthGradient);
float baseWaterOpacity = mix(uWaterOpacity, uWaterOpacityDeep, depthGradient);

float finalAlpha = 0.0;
vec3 finalColor = vec3(1.0);
float iceCover = 0.0;
float seaFoam = 0.0;
vec2 worldDx = dFdx(vWorldPosition.xz);
vec2 worldDy = dFdy(vWorldPosition.xz);

if (effectsOn) {
  float sea = seaShare(vWorldPosition.xz);
  float shoreMask = smoothstep(uShoreMaskThreshold, 0.0, waterDepth);

  if (uRipplesRatio > 0.001 && sea < 0.99 && shoreMask > 0.001) {
    float smoothDepth = clamp((uWaterLevel - sampleHeightSmooth(vHeightUv)) / columnDepth, 0.0, 1.0);

    vec2 gradientTexel = vec2(2.0 / uHeightSize, 0.0);
    float slopeX = texture2D(uHeightMap, vHeightUv + gradientTexel.xy).r
                 - texture2D(uHeightMap, vHeightUv - gradientTexel.xy).r;
    float slopeZ = texture2D(uHeightMap, vHeightUv + gradientTexel.yx).r
                 - texture2D(uHeightMap, vHeightUv - gradientTexel.yx).r;
    float slopeMask = smoothstep(0.015, 0.08, length(vec2(slopeX, slopeZ)));

    float noise1 = texture2D(uPerlinNoise, vHeightUv * uNoiseScale1 + uWaterTime * uNoiseSpeed1).r;
    float noise2 = texture2D(uPerlinNoise, vHeightUv * uNoiseScale2 - uWaterTime * uNoiseSpeed2).g;
    float combinedNoise = noise1 * uNoiseMix1 + noise2 * uNoiseMix2;
    float noisyDepth = smoothDepth + combinedNoise * uNoiseDepthInfluence;

    float objectAge = contactAge(vWorldPosition.xz);
    float objectNear = 1.0 - objectAge;
    noisyDepth -= objectNear * objectNear * uContactShore.y;

    float ripplePattern = fract((noisyDepth + uWaterTime) * uRippleFrequency);
    float rippleRing = smoothstep(0.0, uRippleInnerEdge, ripplePattern)
                     * smoothstep(uRippleOuterEdge, uRippleInnerEdge, ripplePattern);
    float breakupMask = smoothstep(uBreakupMin, uBreakupMax, combinedNoise);
    rippleRing *= shoreMask * breakupMask * slopeMask;
    rippleRing *= smoothstep(0.0, uWaterDepthFade, smoothDepth);
    rippleRing *= smoothstep(uContactShore.x * 0.55, uContactShore.x, objectAge);
    finalAlpha = max(finalAlpha, rippleRing * uRippleOpacity * uRipplesRatio * (1.0 - sea));
  }

  if (uRipplesRatio > 0.001 && sea > 0.01 && depthBelowWater < 4.2) {
    vec2 cell = vec2(0.8 / uHeightSize);
    float heightA = texture2D(uHeightMap, vHeightUv - cell).r;
    float heightB = texture2D(uHeightMap, vHeightUv + vec2(cell.x, -cell.y)).r;
    float heightC = texture2D(uHeightMap, vHeightUv + vec2(-cell.x, cell.y)).r;
    float heightD = texture2D(uHeightMap, vHeightUv + cell).r;
    float bedHeight = 0.25 * (heightA + heightB + heightC + heightD);
    vec2 rise = vec2(heightB + heightD - heightA - heightC, heightC + heightD - heightA - heightB) / (4.0 * cell) * uHeightUv.x;
    float steep = max(length(rise), 0.12);
    float offshore = max(uWaterLevel - bedHeight, 0.0) / steep;
    float pixel = (abs(dot(rise, worldDx)) + abs(dot(rise, worldDy))) / steep;
    seaFoam = seaWaterFoam(seaPoint(vWorldPosition.xz, worldDx, worldDy, -offshore, pixel));
    seaFoam *= sea * 0.94 * uRipplesRatio * smoothstep(uContactShore.x * 0.55, uContactShore.x, contactAge(vWorldPosition.xz));
    finalAlpha = max(finalAlpha, seaFoam);
  }

  if (uSplashesRatio > 0.001) {
    vec2 splashUv = vWorldPosition.xz * uSplashesNoiseFrequency;
    vec2 splashNoise = texture2D(uPerlinNoise, splashUv * 0.20 + vec2(uWaterTime * 0.40, -uWaterTime * 0.30)).rg;
    vec2 distortion = (splashNoise - 0.5) * 0.4;
    vec2 timeOffset = vec2(sin(uWaterTime * 0.15) * 0.3, cos(uWaterTime * 0.12) * 0.3);
    vec3 splashCells = voronoiRain((splashUv + distortion + timeOffset) * 2.0 - 1.0, 5.5);
    float cellRandom = splashCells.b;
    float cellId = cellRandom * 123456.0;
    float splashTime = uWaterTime * 20.0 * uSplashesTimeFrequency
                     + cellRandom * 3.0 + splashNoise.r * 1.5 + splashNoise.g * 1.2;
    float splash = fract(splashCells.r - splashTime);
    float edge = smoothstep(uSplashesEdgeAttenuationLow, uSplashesEdgeAttenuationHigh, splashCells.g);
    float thickness = uSplashesThickness * edge * (0.6 + splashNoise.g * 0.8);
    float innerEdge = thickness * 0.8;
    splash = smoothstep(innerEdge - 0.02, innerEdge, splash) * smoothstep(thickness + 0.02, thickness, splash);
    float timeVariation = sin(uWaterTime * 0.5 + cellId) * 0.5 + 0.5;
    float visible = fract(fract(cellRandom * 1.37) + splashNoise.r * 0.8 + splashNoise.g * 0.4 + timeVariation * 0.3);
    splash *= step(visible, uSplashesRatio * 0.25);
    finalAlpha = max(finalAlpha, splash);
    if (splash > 0.01) finalColor = mix(finalColor, vec3(1.0), splash * 0.8);
  }

  if (uIceRatio > 0.001 && depthBelowWater < max(uIceShape.z, uIceShape.y) * 1.8 + 1.5) {
    float iceCell = max(uIceShape.x, 0.1);
    float shelfDepthLimit = max(uIceShape.y, 0.01);
    float reachDepth = max(uIceShape.z, shelfDepthLimit + 0.01);
    vec2 toCamera = normalize(cameraPosition.xz - vWorldPosition.xz + vec2(1e-4));

    vec2 iceMid = texture2D(uPerlinNoise, vWorldPosition.xz * 0.17).rg - 0.5;
    vec2 iceWarp = (texture2D(uPerlinNoise, vWorldPosition.xz * 0.021).rg - 0.5) * 1.8 + iceMid * 0.5;

    vec4 floeCells = voronoiIce((vWorldPosition.xz + iceWarp) / iceCell);
    float randomA = floeCells.w;
    float randomB = fract(randomA * 7.31);
    float randomC = fract(randomA * 3.77);
    vec2 centreUv = vHeightUv + floeCells.xy * iceCell * uHeightUv.x;
    float centreDepth = uWaterLevel - texture2D(uHeightMap, centreUv).r;
    float pack = texture2D(uPerlinNoise, (vWorldPosition.xz + floeCells.xy * iceCell) * 0.009 + 0.37).g;
    float packWeight = smoothstep(0.3, 0.7, pack);
    float reachLimit = mix(shelfDepthLimit * 1.5, reachDepth * 1.8, packWeight);
    float offshore = smoothstep(shelfDepthLimit * 0.5, reachLimit, centreDepth);
    float present = step(randomB, uIceShape.w * mix(0.55, 1.0, packWeight) * (1.0 - offshore));
    float grow = smoothstep(randomC * 0.6, randomC * 0.6 + 0.4, uIceRatio);
    float gapOpen = mix(0.1, 0.32, randomA) + offshore * 0.22;
    float gap = mix(1.2, gapOpen, grow);
    float floeEdge = floeCells.z * present - gap;
    vec2 slabDirection = -floeCells.xy;

    vec4 chipCells = voronoiIce((vWorldPosition.xz - iceWarp) / iceCell * 2.7 + 31.7);
    float chipOn = step(fract(chipCells.w * 5.13),
                        0.3 * uIceRatio * (1.0 - smoothstep(shelfDepthLimit, reachDepth, depthBelowWater)));
    float chipEdge = (chipCells.z * chipOn - 0.34) / 2.7;
    if (chipEdge > floeEdge) {
      floeEdge = chipEdge;
      slabDirection = -chipCells.xy;
      randomA = chipCells.w;
    }

    float shelfNoise = texture2D(uPerlinNoise, vWorldPosition.xz * 0.045).r;
    float shelfThreshold = shelfDepthLimit * (0.2 + 1.1 * shelfNoise + 1.2 * iceMid.r) * uIceRatio;
    vec2 shelfWarp = iceWarp * 4.0 + iceMid * 3.0;
    float shelfDepth = uWaterLevel - texture2D(uHeightMap, vHeightUv + shelfWarp * uHeightUv.x).r;
    float shelfEdge = (shelfThreshold - shelfDepth) / shelfDepthLimit;
    shelfEdge = max(shelfEdge, (shelfDepthLimit * 0.12 * uIceRatio - depthBelowWater) / shelfDepthLimit);

    float isFloe = step(shelfEdge, floeEdge);
    float blendWidth = 0.06;
    float blend = max(blendWidth - abs(floeEdge - shelfEdge), 0.0) / blendWidth;
    float iceEdge = max(floeEdge, shelfEdge) + blend * blend * blendWidth * 0.25;
    float iceAntialias = max(fwidth(iceEdge) * 1.5, 1e-4);
    float ice = smoothstep(0.0, iceAntialias, iceEdge);
    finalAlpha = max(finalAlpha, ice * 0.97);

    if (ice > 0.01) {
      float facing = dot(normalize(slabDirection + vec2(1e-4)), toCamera);
      float rimWidth = max(uIceShade.x, 1e-3) * mix(0.35, 2.4, smoothstep(-0.4, 1.0, facing));
      float iceRim = (1.0 - smoothstep(rimWidth * 0.7, rimWidth, floeEdge))
                   * (1.0 - smoothstep(-0.04, 0.04, shelfEdge));
      iceRim = max(iceRim, (1.0 - smoothstep(0.0, 0.03, shelfEdge)) * (1.0 - isFloe) * 0.5);
      float iceSnow = texture2D(uPerlinNoise, vWorldPosition.xz * 0.11).g;
      vec3 iceTop = uIceColor * (1.0 - uIceShade.y + uIceShade.y * 2.0 * iceSnow);
      iceTop *= mix(1.0, 0.93 + 0.1 * randomA, isFloe);
      finalColor = mix(finalColor, mix(iceTop, uIceRimColor, iceRim * 0.9), ice);
      iceCover = ice;
    }
  }

  if (finalAlpha < uDiscardThreshold) finalAlpha = seaFoam;

  if (uSurfaceRatio > 0.001 && vDetailFade > 0.001) {
    vec2 warp = (texture2D(uPerlinNoise, vWorldPosition.xz * 0.013).rg - 0.5) * 6.0;
    vec2 surfaceUv = (vWorldPosition.xz + warp) * uSurfaceScale;
    vec2 surfaceA = mat2(0.939, -0.343, 0.343, 0.939) * surfaceUv;
    vec2 surfaceB = mat2(0.796, 0.605, -0.605, 0.796) * surfaceUv;
    float surfaceNoise = texture2D(uPerlinNoise, surfaceA + uWaterTime * uSurfaceSpeed * vec2(1.0, 0.62)).r * 0.5
                       + texture2D(uPerlinNoise, surfaceB * 1.83 - uWaterTime * uSurfaceSpeed * vec2(0.71, 1.0)).g * 0.5;
    float threshold = uSurfaceThreshold;
    float width = uSurfaceWidth;
    float band = smoothstep(threshold - width, threshold - width * 0.25, surfaceNoise)
               * smoothstep(threshold + width, threshold + width * 0.25, surfaceNoise);
    band *= smoothstep(0.0, uWaterDepthFade, waterDepth);
    band *= vDetailFade * uSurfaceRatio;
    float bandAlpha = band * uSurfaceOpacity;
    if (bandAlpha > finalAlpha) {
      finalColor = mix(finalColor, uSurfaceColor, band);
      finalAlpha = bandAlpha;
    }
  }
}

float effectAlpha = clamp(finalAlpha, 0.0, 1.0);
vec3 effectColor = mix(vec3(1.0), finalColor, max(effectAlpha * 0.85, iceCover));
float outAlpha = effectAlpha + baseWaterOpacity * (1.0 - effectAlpha);
diffuseColor.rgb = (effectColor * effectAlpha + baseWaterColor * baseWaterOpacity * (1.0 - effectAlpha)) / max(outAlpha, 1e-4);
diffuseColor.a = outAlpha;

{
  vec2 normalUv = vWorldPosition.xz * uNormalParams.x;
  float normalTime = uWaterTime * uNormalParams.y;
  vec2 normalA = texture2D(uPerlinNoise, mat2(0.939, -0.343, 0.343, 0.939) * normalUv + normalTime * vec2(1.0, 0.62)).rg;
  vec2 normalB = texture2D(uPerlinNoise, mat2(0.796, 0.605, -0.605, 0.796) * normalUv * 2.3 - normalTime * vec2(0.71, 1.0)).rg;
  gWaterSlope = (normalA + normalB - 1.0) * uNormalParams.z;
  gWaterMirror = smoothstep(0.0, max(uReflectionShoreFade, 1e-3), depthBelowWater) * (1.0 - effectAlpha * 0.85);
  vec2 light = normalize(uGlitterDirection.xz + vec2(1e-5));
  gGlitterUv = vec2(dot(vWorldPosition.xz, vec2(-light.y, light.x)), dot(vWorldPosition.xz, light));
  gGlitterDx = dFdx(gGlitterUv);
  gGlitterDy = dFdy(gGlitterUv);
}
