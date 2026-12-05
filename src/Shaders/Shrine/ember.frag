uniform vec3 uBody;
uniform vec3 uCore;
varying float vLife;
varying float vPhase;

void main() {
  float radius = length(gl_PointCoord - 0.5) * 2.0;
  if (radius > 1.0) discard;
  float fade = smoothstep(0.0, 0.1, vLife) * (1.0 - smoothstep(0.55, 1.0, vLife));
  fade *= 0.7 + 0.3 * sin(vLife * 60.0 + vPhase * 90.0);
  vec3 color = mix(uCore * 1.4, uBody * 1.4, smoothstep(0.0, 0.7, vLife));
  gl_FragColor = vec4(color, (1.0 - radius * radius) * fade);
  #include <colorspace_fragment>
}
