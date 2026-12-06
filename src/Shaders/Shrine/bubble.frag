uniform vec3 uHot;
uniform vec3 uWarm;
uniform vec3 uDeep;
varying float vLife;

void main() {
  float radius = length(gl_PointCoord - 0.5) * 2.0;
  float swell = 1.0 - smoothstep(0.72, 0.78, vLife);
  float popped = smoothstep(0.72, 0.78, vLife);
  float dome = (1.0 - smoothstep(0.55, 0.65, radius)) * swell;
  float ring = (1.0 - smoothstep(0.06, 0.12, abs(radius - 0.55 - popped * 0.4 * (vLife - 0.75) * 4.0))) * popped * (1.0 - smoothstep(0.85, 1.0, vLife));
  float shape = max(dome, ring);
  if (shape < 0.5) discard;
  float shine = 1.0 - smoothstep(0.0, 0.35, length(gl_PointCoord - vec2(0.38, 0.35)) * 2.0);
  vec3 color = mix(uWarm, uDeep, smoothstep(0.35, 0.6, radius) * swell);
  color = mix(color, uHot * 1.3, max(shine * swell, ring));
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
