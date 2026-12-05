uniform vec4 uWaves[WAVE_COUNT]; // x heading rad, y wavelength m, z amplitude m, w steepness 0 to 1
uniform float uWaveTime; // s, scaled so the pool stays calm

vec3 waveOffset(vec2 point) {
  vec3 offset = vec3(0.0);
  for (int i = 0; i < WAVE_COUNT; i++) {
    vec4 wave = uWaves[i];
    vec2 heading = vec2(cos(wave.x), sin(wave.x));
    float number = 6.2831853 / wave.y;
    float phase = number * (dot(heading, point) - sqrt(9.8 / number) * uWaveTime);
    float pinch = wave.w / (number * wave.z * float(WAVE_COUNT));
    offset.xz += heading * pinch * wave.z * cos(phase);
    offset.y += wave.z * sin(phase);
  }
  return offset;
}

vec3 waveNormal(vec2 point) {
  vec3 normal = vec3(0.0, 1.0, 0.0);
  for (int i = 0; i < WAVE_COUNT; i++) {
    vec4 wave = uWaves[i];
    vec2 heading = vec2(cos(wave.x), sin(wave.x));
    float number = 6.2831853 / wave.y;
    float phase = number * (dot(heading, point) - sqrt(9.8 / number) * uWaveTime);
    float pinch = wave.w / (number * wave.z * float(WAVE_COUNT));
    float tilt = number * wave.z;
    normal.xz -= heading * tilt * cos(phase);
    normal.y -= pinch * tilt * sin(phase);
  }
  return normalize(normal);
}
