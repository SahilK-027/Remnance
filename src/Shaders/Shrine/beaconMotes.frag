uniform vec3 uColor;
uniform float uOpacity;
uniform float uIntensity;
uniform float uDay;

varying float vFade;

void main() {
  vec2 offset = gl_PointCoord - 0.5;
  float spark = exp(-dot(offset, offset) * 20.0);
  if (spark < 0.01) discard;
  vec3 color = mix(uColor, vec3(1.0), spark * 0.6);
  float alpha = spark * vFade * uOpacity;
  gl_FragColor = glowFog(vec4(color * alpha * uIntensity * mix(1.4, 1.0, uDay), alpha * 0.5));

  #include <colorspace_fragment>
}
