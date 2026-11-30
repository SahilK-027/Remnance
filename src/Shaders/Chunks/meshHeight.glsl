uniform sampler2D uBakedHeightMap;
uniform float uBakedHeightSize; // texels per side, one per mesh vertex

float bakedMeshHeight(vec2 uv) {
  float size = uBakedHeightSize;
  float segments = size - 1.0;
  vec2 grid = clamp(uv, 0.0, 1.0) * segments;
  vec2 cell = clamp(floor(grid), 0.0, segments - 1.0);
  vec2 local = clamp(grid - cell, 0.0, 1.0);
  float heightA = texture2D(uBakedHeightMap, (cell + vec2(0.5, 0.5)) / size).r;
  float heightB = texture2D(uBakedHeightMap, (cell + vec2(1.5, 0.5)) / size).r;
  float heightC = texture2D(uBakedHeightMap, (cell + vec2(0.5, 1.5)) / size).r;
  float heightD = texture2D(uBakedHeightMap, (cell + vec2(1.5, 1.5)) / size).r;
  if (local.x + local.y <= 1.0) return heightA + (heightB - heightA) * local.x + (heightC - heightA) * local.y;
  return heightD + (heightB - heightD) * (1.0 - local.y) + (heightC - heightD) * (1.0 - local.x);
}
