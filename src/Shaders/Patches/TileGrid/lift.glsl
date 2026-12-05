float tileLift = min(max(aTileGlow.r, max(aTileGlow.g, aTileGlow.b)), 3.0);
float failWave = 0.0;
if (uFailTime >= 0.0) {
  float failReach = (distance(aTileCell, uFailOrigin) - uFailTime * 15.0) * 0.4;
  failWave = exp(-failReach * failReach) * exp(-uFailTime * 1.1);
}
float solveWave = 0.0;
if (uSolveTime >= 0.0) {
  float solveReach = (aTileCell.y - uSolveTime * 11.0) * 0.45;
  solveWave = exp(-solveReach * solveReach);
}
transformed.y += tileLift * 0.016 + solveWave * 0.08 - failWave * 0.09 - aTileInfo.x * 0.045;
