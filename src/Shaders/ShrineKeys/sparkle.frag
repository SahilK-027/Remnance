varying float vTwinkle;
varying vec3 vColor;

void main() {
  vec2 offset = gl_PointCoord - 0.5;
  float distance = length(offset);
  float core = smoothstep(0.2, 0.0, distance);
  float arms = smoothstep(0.035, 0.0, min(abs(offset.x), abs(offset.y))) * smoothstep(0.5, 0.08, distance);
  float alpha = (core + arms * 0.85) * vTwinkle;
  gl_FragColor = glowFog(vec4(mix(vColor, vec3(1.0), 0.55) * 1.4 * alpha, 0.0));

  #include <colorspace_fragment>
}
