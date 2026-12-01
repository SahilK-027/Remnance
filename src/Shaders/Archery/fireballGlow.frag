uniform float uOpacity;
uniform float uSize;

varying vec2 vUv;
varying float vPlaneDistance;

void main() {
  float radius = length(vUv - 0.5) * 2.0;
  if (radius > 1.0) discard;
  float alpha = exp(-radius * radius * 4.0) * (1.0 - smoothstep(0.85, 1.0, radius));
  vec3 color = mix(vec3(1.0, 0.56, 0.3), vec3(1.0, 0.35, 0.07), smoothstep(0.15, 0.7, radius));
  alpha *= smoothstep(-0.02 * uSize, 0.18 * uSize, vPlaneDistance);
  gl_FragColor = vec4(pow(color, vec3(2.2)) * 1.2, alpha * uOpacity);
}
