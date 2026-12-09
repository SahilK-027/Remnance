#include "../Chunks/loaderSeason.glsl"

varying float vAlpha;
varying float vCyan;

void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float soft = smoothstep(1.0, 0.0, d);
  vec3 color = mix(vec3(1.0, 0.86, 0.45), vec3(0.35, 0.86, 0.88), vCyan);
  gl_FragColor = vec4(seasonColor(mix(color, vec3(1.0), smoothstep(0.45, 0.0, d)), vec2(0.5)), soft * vAlpha * 0.85);
}
