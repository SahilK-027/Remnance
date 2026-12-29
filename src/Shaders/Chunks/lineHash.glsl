#ifndef LINE_HASH
#define LINE_HASH

float lineHash(float n) {
  return fract(sin(n) * 43758.5453);
}

#endif
