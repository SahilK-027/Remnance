diffuseColor.a *= effectsOn ? 1.0 : 1.0 - sea;
if (depthBelowWater > -0.08) seaFlag = sea;
if (seaFlag > 0.01) {
  vec2 place = vWorldPosition.xz;
  vec3 coast = texture2D(uSeaMap, vHeightUv).rgb;
  float off = max(coast.r, 0.0);
  float depth = max(depthBelowWater, 0.0);
  float edgeNoise = texture2D(uPerlinNoise, place * 0.018).r - 0.5;
  float unevenDepth = depth + edgeNoise * 2.2 * smoothstep(0.4, 2.0, depth);

  vec3 color = mix(vec3(0.60, 0.47, 0.27), vec3(0.32, 0.47, 0.30), smoothstep(0.05, 0.8, unevenDepth));
  color = mix(color, vec3(0.115, 0.44, 0.37), smoothstep(0.6, 2.0, unevenDepth));
  color = mix(color, vec3(0.020, 0.27, 0.34), smoothstep(1.8, 4.2, unevenDepth));
  color = mix(color, vec3(0.008, 0.115, 0.29), smoothstep(4.0, 7.2, unevenDepth + off * 0.03));
  float cover = mix(0.08 * smoothstep(0.0, 0.35, depth), 0.36, smoothstep(0.0, 1.6, depth));
  cover = mix(cover, 0.96, smoothstep(1.8, 5.2, depth));

  float open = smoothstep(3.0, 7.5, depth);
  if (open > 0.01) {
    vec2 broad = texture2D(uPerlinNoise, place * 0.0031 + uWaterTime * vec2(0.0006, 0.0004)).rg;
    vec2 bent = place + (broad - 0.5) * 90.0;
    float middle = texture2D(uPerlinNoise, mat2(0.81, -0.59, 0.59, 0.81) * bent * vec2(0.0083, 0.0137) + uWaterTime * vec2(0.002, -0.0012)).g;
    color *= mix(1.0, 0.82 + 0.36 * smoothstep(0.38, 0.62, broad.r * 0.45 + middle * 0.55), open);
  }

  float pixelSize = length(worldDx) + length(worldDy);
  float netShown = smoothstep(0.15, 0.7, depth) * (1.0 - smoothstep(4.5, 7.0, depth)) * (1.0 - smoothstep(0.25, 0.9, pixelSize));
  if (netShown > 0.01) {
    vec2 warp = (texture2D(uPerlinNoise, place * 0.09 + uWaterTime * vec2(0.03, -0.022)).rg - 0.5) * 0.55;
    float strand = texture2D(uFoamWeb, place * 0.075 + warp * 0.35 + uWaterTime * vec2(0.006, 0.004)).r;
    float line = 1.0 - smoothstep(0.012, 0.075 + pixelSize * 0.2, strand);
    line *= 0.35 + 0.65 * smoothstep(0.42, 0.62, warp.x + 0.5);
    vec3 glow = mix(vec3(0.86, 0.78, 0.42), vec3(0.24, 0.86, 0.80), smoothstep(0.6, 2.0, depth));
    color = mix(color, glow, line * netShown * 0.72);
    cover = max(cover, line * netShown * 0.66);
  }

  if (off < 15.0) {
    seaRoom = coast.b;
    SeaPaint waves = paintSea(place, worldDx, worldDy, -off, coast.g);
    waves.foam *= smoothstep(uContactShore.x * 0.55, uContactShore.x, contactAge(place));
    float body = smoothstep(0.15, 1.3, depth);
    waves.swell *= body;
    waves.face *= body;
    color = mix(color, vec3(0.012, 0.225, 0.235), waves.swell * 0.66);
    color = mix(color, vec3(0.115, 0.55, 0.36), waves.face * 0.62);
    cover = max(cover, max(waves.swell * 0.78, waves.face * 0.62));
    vec3 foamColor = seaFoamColor(place, seaBlur(worldDx, worldDy), waves.thick);
    float covered = 1.0 - (1.0 - cover) * (1.0 - waves.foam);
    color = mix(color, foamColor, waves.foam / max(covered, 0.001));
    cover = covered;
    seaCalm = 1.0 - waves.foam;
  }
  color = mix(color, vec3(1.0), rainRings * 0.8);
  cover = max(cover, rainRings);
  seaFlag *= 1.0 - 0.7 * open;
  float share = seaFlag * (1.0 - iceCover);
  diffuseColor.rgb = mix(diffuseColor.rgb, color, share);
  diffuseColor.a = mix(diffuseColor.a, cover, share);
  seaCalm = mix(1.0, seaCalm * mix(0.22, 0.8, open), share);
}
