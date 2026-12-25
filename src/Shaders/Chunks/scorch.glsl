// Brown of a scorched leaf, from a dark edge to a baked red-brown
vec3 scorchColor(float light, float roll) {
  vec3 dark = vec3(0.022, 0.009, 0.005);
  vec3 baked = mix(vec3(0.13, 0.042, 0.014), vec3(0.24, 0.092, 0.028), roll);
  return mix(dark, baked, 0.15 + 0.85 * light) * (roll < 0.25 ? 0.45 : 1.0);
}
