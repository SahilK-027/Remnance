vec2 dropSquare = (vDropUv - 0.5) * 2.0;
float dropAlpha;
if (vDropShape.w < 0.5) {
  float dropRadius = length(vec2(dropSquare.x, dropSquare.y * (dropSquare.y > 0.0 ? 1.0 : 0.85)));
  dropAlpha = smoothstep(1.0, 0.72, dropRadius);
  diffuseColor.rgb = vDropColor * mix(0.65, 1.0, smoothstep(1.0, 0.2, dropRadius));
} else {
  float dropRadius = length(dropSquare);
  float dropLump = dropHash(floor(dropSquare * 3.0 + 7.0)) * 0.25;
  dropAlpha = smoothstep(1.0, 0.1, dropRadius + dropLump * dropRadius) * 0.85;
  diffuseColor.rgb = vDropColor;
}
diffuseColor.a *= dropAlpha * vDropShape.z;
if (diffuseColor.a < 0.004) discard;
