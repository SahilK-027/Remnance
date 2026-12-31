float meltLine(float take) {
  return mix(-0.62, 0.72, smoothstep(0.12, 0.8, take));
}
