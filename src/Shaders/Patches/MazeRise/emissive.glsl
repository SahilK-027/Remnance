if (vStir > 0.002) {
  float along = vStone.x + vStone.z;
  float lick = planeFbm(vec2(along * 1.6, vStone.y * 0.8 - uSeamTime * 1.1));
  float height = max(vStone.y, 0.0);
  float wash = exp(-height * mix(3.4, 1.3, lick)) * (0.35 + 0.75 * lick);
  float seam = exp(-height * 26.0);
  totalEmissiveRadiance += (uSeam * wash * 0.55 + mix(uSeam, uSeamHot, 0.6) * seam * 0.9) * vStir;
}
