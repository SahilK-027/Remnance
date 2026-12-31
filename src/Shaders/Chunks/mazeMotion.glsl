#ifndef MAZE_MOTION
#define MAZE_MOTION

float sinkShare(float clock, float near) {
  return clamp((clock - (1.0 - near) * MAZE_SINK_SPREAD) / MAZE_SINK_TIME, 0.0, 1.0);
}

float riseShare(float clock, float near) {
  return clamp((clock - near * MAZE_RISE_SPREAD) / MAZE_RISE_TIME, 0.0, 1.0);
}

float sinkEase(float t) {
  return t * t * (1.6 - 0.6 * t);
}

float riseEase(float t) {
  float u = 1.0 - pow(1.0 - t, 2.4);
  return u * u * (1.5 - 0.5 * u);
}

#endif
