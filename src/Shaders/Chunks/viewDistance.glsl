float distanceAt(vec2 spot) {
  return -getViewZ(readDepth(spot));
}
