uniform sampler2D uBurnMap; // ground heat, ground burnt, tree heat, tree burnt
uniform vec4 uBurn; // centre xz, 1 over the map's width, 1 while anything burns or is burnt

vec4 burnSample(vec2 world, float blur) {
  if (uBurn.w < 0.5) return vec4(0.0);
  vec2 away = abs(world - uBurn.xy) * uBurn.z;
  if (max(away.x, away.y) > 0.47) return vec4(0.0);
  return textureLod(uBurnMap, world * uBurn.z, blur);
}

vec4 burnAt(vec2 world) {
  return burnSample(world, 0.0);
}
