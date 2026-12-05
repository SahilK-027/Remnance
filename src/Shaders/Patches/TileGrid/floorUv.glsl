vec2 tileBakedUv = uFloorLightOrigin + (instanceMatrix * vec4(position, 1.0)).xz * uFloorLightScale;
#undef LIGHTMAP_UV
#define LIGHTMAP_UV tileBakedUv
vec2 tileSlab = fract(sin(vec2(dot(aTileCell, vec2(127.1, 311.7)), dot(aTileCell, vec2(269.5, 183.3)))) * 43758.5453);
vec2 tileFlip = step(0.5, fract(tileSlab * 7.0));
vec2 tileMarbleUv = tileSlab + abs(tileFlip - uv) * uMarbleSpan;
#undef MAP_UV
#define MAP_UV tileMarbleUv
