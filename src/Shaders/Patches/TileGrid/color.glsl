vec2 tileQuad = vTileUv * 2.0 - 1.0;
vec2 tileAbs = abs(tileQuad);
float tileEdge = max(tileAbs.x, tileAbs.y);
float tileFace = step(0.5, vTileTop);
float tileTone = 0.9 + 0.2 * fract(sin(dot(vTileCell, vec2(12.9898, 78.233))) * 43758.5453);
diffuseColor.rgb *= mix(1.0, tileTone, tileFace);
