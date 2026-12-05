uniform vec3 uTheme;
uniform vec3 uCore;
uniform float uBoost;

varying float vTwinkle;
varying float vAlive;
varying float vCore;

void main() {
  float reach = length(gl_PointCoord - 0.5) * 2.0;
  if (reach > 1.0 || vAlive < 0.5) discard;
  float alpha = reach < 0.55 ? 1.0
              : reach < 0.75 ? mix(1.0, 0.5, (reach - 0.55) / 0.2)
              : mix(0.5, 0.0, (reach - 0.75) / 0.25);
  vec3 color = mix(uTheme, uCore, vCore) * uBoost * vTwinkle;
  gl_FragColor = vec4(color * alpha, alpha);
}
