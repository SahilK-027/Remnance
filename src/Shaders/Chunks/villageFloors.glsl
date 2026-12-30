uniform sampler2D uFloorMap; // red where a floor covers the ground
uniform vec4 uFloorArea; // centre xz, 1 over the map's width, 1 near a village

float floorAt(vec2 world) {
  if (uFloorArea.w < 0.5) return 0.0;
  vec2 uv = (world - uFloorArea.xy) * uFloorArea.z + 0.5;
  if (max(abs(uv.x - 0.5), abs(uv.y - 0.5)) > 0.5) return 0.0;
  return textureLod(uFloorMap, uv, 0.0).r;
}
