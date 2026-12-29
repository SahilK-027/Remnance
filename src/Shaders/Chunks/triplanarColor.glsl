#ifndef TRIPLANAR_COLOR
#define TRIPLANAR_COLOR

vec3 triplanarColor(sampler2D map, vec3 position, vec3 n, float scale) {
  vec3 weights = pow(abs(n), vec3(4.0));
  weights /= max(weights.x + weights.y + weights.z, 1e-4);
  return texture2D(map, position.zy * scale).rgb * weights.x
       + texture2D(map, position.xz * scale).rgb * weights.y
       + texture2D(map, position.xy * scale).rgb * weights.z;
}

#endif
