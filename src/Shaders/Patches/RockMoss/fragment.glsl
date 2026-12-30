{
  vec3 paint = texture2D(uMossPaint, vPaintUv).rgb;
  float depth = paint.x - 0.5 + 0.05 * sin(vMossWorldPos.x * 0.7) * sin(vMossWorldPos.z * 0.8) + uMossIce * 0.04;
  float inland = 1.0 - smoothstep(uIslandRadius - uBeachRingWidth * 1.6, uIslandRadius - uBeachRingWidth, length(vMossWorldPos.xz));
  float edge = max(fwidth(depth) * 0.8, 0.010);
  float coverage = smoothstep(-edge, edge, depth) * inland;

  float darkest = min(1.5, 0.20 / max(uPaintColor1.r, uPaintColor1.g));
  float lightest = min(2.5, 0.42 / max(uPaintColor2.r, uPaintColor2.g));
  vec3 mossCol = mix(uPaintColor1 * darkest, (uPaintColor2 + uPaintColor2.g * 0.05) * lightest, paint.y);
  vec3 iceCol = mix(vec3(0.60, 0.72, 0.85), vec3(0.86, 0.92, 0.97), smoothstep(0.08, 0.40, paint.y));
  iceCol = mix(iceCol, vec3(1.0), smoothstep(0.38, 0.65, paint.y));

  float grain = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  vec3 cream = mix(vec3(0.600, 0.490, 0.330), vec3(0.580, 0.520, 0.435), uMossIce);
  diffuseColor.rgb = cream * mix(0.86, 1.04, smoothstep(0.05, 0.40, grain));
  diffuseColor.rgb *= 1.0 + (paint.z * 2.0 - 1.0) * 0.34;

  float stain = smoothstep(-0.05, 0.0, depth) * inland * (1.0 - coverage);
  diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.74, 0.78, 0.58), vec3(0.80), uMossIce), stain);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(mossCol, iceCol, uMossIce), coverage);
}
