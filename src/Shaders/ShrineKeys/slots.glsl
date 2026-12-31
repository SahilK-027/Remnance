uniform vec4 uSpots[KEYS]; // x, y, z, size (0 once gone)
uniform float uTakes[KEYS]; // 0 waiting, up to 1 while taken
uniform float uPhaseStep;
uniform float uTime;

int regionOf(int slot) {
  return slot / KEYS_PER_REGION;
}

float phaseOf(int slot) {
  return float(slot) * uPhaseStep;
}
