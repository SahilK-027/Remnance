uniform vec3 uBody;
uniform vec3 uCore;
varying float vLife;
varying float vPhase;

void main() {
  float radius = length(gl_PointCoord - 0.5) * 2.0;
  float size = 1.0 - smoothstep(0.6, 1.0, vLife);
  if (radius > size) discard;
  float shine = 1.0 - smoothstep(0.0, 0.3, length(gl_PointCoord - vec2(0.36, 0.34)) * 2.0);
  vec3 color = mix(uBody, uCore * 1.3, shine);
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
