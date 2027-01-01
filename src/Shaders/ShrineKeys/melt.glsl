float meltLine(float take) {
  return mix(-0.56, 0.72, min(take / 0.7, 1.0));
}
