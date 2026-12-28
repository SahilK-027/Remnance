uniform vec3 uRings[RINGS];
uniform vec3 uHitColor;
uniform vec4 uHits[HITS];
uniform float uPulse;
uniform float uTime;
varying vec2 vFace;
void main() {
  float reach = length(vFace);
  float band = reach * float(RINGS);
  int ring = int(min(floor(band), float(RINGS - 1)));
  vec3 color = uRings[0];
  for (int i = 1; i < RINGS; i++) if (i == ring) color = uRings[i];
  float shade = 0.92 + 0.08 * (vFace.y - vFace.x) * 0.5;
  color *= shade;
  float glow = 1.0 + uPulse * 0.6;
  for (int i = 0; i < HITS; i++) {
    float age = uTime - uHits[i].z;
    float spot = smoothstep(0.12, 0.0, distance(vFace, uHits[i].xy));
    color = mix(color, uHitColor, spot * exp(-age * 0.8));
  }
  gl_FragColor = vec4(color * glow, 1.0);
}
