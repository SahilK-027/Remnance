uniform vec3 uColor;
uniform float uStrength;

varying vec2 vSpot;

void main() {
  float fall = max(0.0, 1.0 - length(vSpot));
  gl_FragColor = vec4(uColor, fall * fall * uStrength);
}
