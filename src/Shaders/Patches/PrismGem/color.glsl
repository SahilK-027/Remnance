{
  vec3 facing = normalize(vGemNormal);
  vec3 view = normalize(vGemView);
  float toView = dot(facing, view);
  float bright = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
  float dim = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
  float edge = smoothstep(uGemEdge.x, uGemEdge.y, dim / max(bright, 0.001));

  float place = dot(vGemPlace, uGemSpread) - uGemTime * uGemFlow;
  vec3 color = prism(place + vGemFacet * uGemFacet + toView * uGemSheen);

  float along = dot(vGemPlace, uGemSlant) + (view.x + view.y) * 2.0;
  float band = floor(along);
  float inBand = fract(along);
  float chance = lineHash(band);
  float width = mix(0.35, 0.95, lineHash(band + 17.0));
  float soft = fwidth(along);
  float lit = step(chance, uGemStreakShare);
  lit *= smoothstep(0.0, soft, inBand) * (1.0 - smoothstep(width, width + soft, inBand));
  vec3 streak = mix(prism(lineHash(band + 5.0)), uGemGold, step(0.75, lineHash(band + 9.0)));
  color = mix(color, streak * 0.75 + 0.25, lit * uGemStreak);

  float rim = 1.0 - abs(toView);
  color += uGemRim * (rim * rim * rim);
  diffuseColor.rgb = mix(color, vec3(1.0), edge);
}
