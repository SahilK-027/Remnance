uniform float uNoiseScale; // 1/m
uniform float uNoiseAmplitude; // m

float snowMound(vec2 worldXZ) {
  float broad = texture2D(uPerlinNoise, worldXZ * uNoiseScale).r;
  float fine = texture2D(uPerlinNoise, worldXZ * uNoiseScale * 3.1 + vec2(0.37, 0.71)).g;
  return ((broad - 0.5) + (fine - 0.5) * 0.3) * uNoiseAmplitude * 1.54;
}
