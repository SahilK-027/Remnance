float waterlineSurface = uWaterlineLevel + max(waterlineWobble(vWaterlineWorld.xz, uWaterlineTime) * uWobbleAmplitude, uWaterlineWidth * 1.3);
float waterlineGap = abs(vWaterlineWorld.y - waterlineSurface);
float waterlineSoft = smoothstep(uWaterlineWidth, 0.0, waterlineGap);
float waterlineEdge = fwidth(waterlineGap);
float waterlineToon = 1.0 - smoothstep(uWaterlineWidth - waterlineEdge, uWaterlineWidth + waterlineEdge, waterlineGap);
float waterlineCore = mix(waterlineSoft, waterlineToon, uFoamSharpness);
float waterlineHalo = smoothstep(uWaterlineWidth + uWaterlineGlow, 0.0, waterlineGap);
float waterlineAmount = clamp(waterlineCore * uWaterlineIntensity + waterlineHalo * 0.5, 0.0, 1.0);
