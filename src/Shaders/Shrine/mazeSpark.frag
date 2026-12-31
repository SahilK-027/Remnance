uniform vec3 uColor;
uniform vec3 uHot;
varying float vGlow;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float light = (smoothstep(1.0, 0.0, d) * 0.5 + smoothstep(0.45, 0.1, d)) * vGlow;
  if (light < 0.01) discard;
  gl_FragColor = vec4(mix(uColor, uHot, 0.5) * light, 0.0);
  #include <colorspace_fragment>
}
