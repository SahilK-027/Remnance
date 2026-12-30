uniform float uWaterLevel;
uniform float uFoamLift;
varying vec2 vFoamPlace;

vec4 foamPlace(vec2 point) {
  vFoamPlace = point;
  return viewMatrix * vec4(point.x, uWaterLevel + uFoamLift, point.y, 1.0);
}
