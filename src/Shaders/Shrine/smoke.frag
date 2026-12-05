uniform vec3 uColor;
varying float vLife;
varying float vPhase;

void main() {
  vec2 offset = gl_PointCoord - 0.5;
  float radius = length(offset) * 2.0 + 0.15 * sin(atan(offset.y, offset.x) * 3.0 + vPhase * 20.0);
  if (radius > 1.0) discard;
  float fade = smoothstep(0.12, 0.35, vLife) * (1.0 - smoothstep(0.6, 1.0, vLife));
  float soft = 1.0 - smoothstep(0.3, 1.0, radius);
  gl_FragColor = vec4(uColor, soft * fade * 0.8);
  #include <colorspace_fragment>
}
