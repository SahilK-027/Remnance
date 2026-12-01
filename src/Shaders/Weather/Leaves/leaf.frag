uniform float uOpacity;
uniform vec3 uLightColor;
uniform vec3 uAmbientColor;
uniform float uLightIntensity;

varying vec3 vColor;
varying float vRotation;
varying float vAlpha;
varying float vSettled;

void main() {
  vec2 offset = gl_PointCoord - 0.5;
  float cosine = cos(vRotation);
  float sine = sin(vRotation);
  offset = vec2(cosine * offset.x - sine * offset.y, sine * offset.x + cosine * offset.y);
  float ellipse = (offset.x * offset.x) / 0.085 + (offset.y * offset.y) / 0.030;
  float blade = 1.0 - smoothstep(0.82, 1.0, ellipse);
  if (blade <= 0.001) discard;
  float rib = 1.0 - smoothstep(0.012, 0.030, abs(offset.y));
  vec3 base = mix(vColor, vColor * 0.68, rib * 0.55);
  base *= 0.86 + 0.14 * (1.0 - abs(offset.x) / 0.30);
  float facing = mix(0.55 + 0.45 * abs(sin(vRotation)), 0.85, vSettled);
  vec3 lit = base * (uAmbientColor + uLightColor * uLightIntensity * facing);
  gl_FragColor = vec4(lit, blade * uOpacity * vAlpha);
}
