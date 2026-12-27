uniform float uProgress;
uniform float uSpin;
uniform float uSeed;
uniform float uOpacity;
uniform vec3 uColor;
varying vec2 vUv;

void main() {
  vec2 point = (vUv - 0.5) * 2.0;
  float radius = length(point);
  if (radius > 1.0) discard;
  float angle = atan(point.y, point.x) * uSpin;
  float eased = 1.0 - (1.0 - uProgress) * (1.0 - uProgress);
  float front = mix(0.3, 0.98, eased);
  float hole = mix(0.0, 0.55, uProgress);
  float arms = sin(angle * 3.0 + radius * 8.0 - uProgress * 10.0 + uSeed);
  float thin = mix(0.15, 0.75, radius);
  float arm = smoothstep(thin, thin + 0.25, arms);
  float band = smoothstep(front, front - 0.25, radius) * smoothstep(hole, hole + 0.25, radius);
  float alpha = arm * band * (1.0 - uProgress) * uOpacity;
  if (alpha <= 0.004) discard;
  gl_FragColor = vec4(uColor, alpha);

  #include <colorspace_fragment>
}
