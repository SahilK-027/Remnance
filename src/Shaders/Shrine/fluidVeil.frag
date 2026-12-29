uniform vec3 uBody; // linear, just under the surface
uniform vec3 uDeep; // linear, further down
uniform float uDepth; // distance the camera is under the surface
uniform float uStrength; // 0 to 1, eased in and out as the camera crosses the surface
uniform float uOpacity;
uniform float uLight; // 0 to 1, daylight reaching the water, 1 in shrine halls
uniform float uTime;
varying vec2 vUv;

void main() {
  vec2 drift = vec2(uTime * 0.05, -uTime * 0.08);
  float murk = surfaceFbm(vUv * 3.0 + drift);
  float sink = clamp(uDepth / 1.2, 0.0, 1.0);
  vec3 color = mix(uBody, uDeep, clamp(sink * 0.7 + murk * 0.5, 0.0, 1.0));
  float edge = length(vUv - 0.5) * 1.4;
  float alpha = uStrength * clamp(uOpacity + edge * 0.15 + (murk - 0.5) * 0.2, 0.0, 0.97);
  gl_FragColor = vec4(color * uLight, alpha);
  #include <colorspace_fragment>
}
