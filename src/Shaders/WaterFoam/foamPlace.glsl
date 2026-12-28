uniform float uWaterLevel;
uniform float uFoamLift;

vec4 foamPlace(vec2 point) {
  return viewMatrix * vec4(point.x, uWaterLevel + uFoamLift, point.y, 1.0);
}
