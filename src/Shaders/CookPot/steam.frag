uniform float uTime;
uniform float uAmount;
uniform vec3 uLit;
uniform vec3 uShade;
varying vec2 vUv;

float steamDensity(vec2 point) {
  float time = uTime * 0.42;
  vec2 warp = vec2(
    shrineFbm(point * 1.5 + vec2(3.7, -time * 1.6)),
    shrineFbm(point * 1.5 + vec2(17.3, -time * 1.2))
  ) - 0.47;
  float billow = shrineFbm(point * vec2(3.0, 2.6) + warp * 1.3 + vec2(0.0, -time * 2.4));
  float x = abs(point.x + warp.x * (0.25 + point.y * 0.5));
  float column = 1.0 - smoothstep(0.1, 0.36 + point.y * 0.08, x);
  float height = smoothstep(0.02, 0.2, point.y) * (1.0 - smoothstep(0.3 + uAmount * 0.3, 0.98, point.y));
  return smoothstep(0.24, 0.62, billow + 0.16 * uAmount) * column * height;
}

void main() {
  if (uAmount <= 0.0) discard;
  vec2 point = vec2(vUv.x - 0.5, vUv.y);
  float density = steamDensity(point);
  float alpha = density * uAmount;
  if (alpha < 0.004) discard;
  float lit = clamp(0.55 + (density - steamDensity(point + vec2(-0.04, 0.05))) * 0.9, 0.0, 1.0);
  gl_FragColor = vec4(mix(uShade, uLit, lit), alpha * 0.86);
  #include <colorspace_fragment>
}
