uniform float uTrailTexel; // m per trail texel
uniform float uNormalPush;

vec2 reliefSlope(vec2 worldXZ) {
  float center = reliefAt(worldXZ);
  float east = reliefAt(worldXZ + vec2(uTrailTexel, 0.0));
  float south = reliefAt(worldXZ + vec2(0.0, uTrailTexel));
  return clamp(vec2(east - center, south - center) / uTrailTexel, vec2(-0.5), vec2(0.5));
}
