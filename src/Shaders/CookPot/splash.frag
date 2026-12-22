uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uGleam;
varying vec2 vUv;

void main() {
  vec2 point = (vUv - 0.5) * 2.0;
  float reach = length(point);
  float alpha = 1.0 - smoothstep(0.78, 1.0, reach);
  if (alpha < 0.01) discard;
  vec3 color = mix(uShallow, uDeep, smoothstep(0.3, 1.0, reach) * 0.6);
  color = mix(color, uGleam, 1.0 - smoothstep(0.08, 0.3, length(point - vec2(-0.25, 0.3))));
  gl_FragColor = vec4(color, alpha * 0.95);
  #include <colorspace_fragment>
}
