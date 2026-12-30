{
  float turn = uDriftTime * aDrift.x;
  float turnCos = cos(turn);
  float turnSin = sin(turn);
  transformed.xz = mat2(turnCos, -turnSin, turnSin, turnCos) * transformed.xz;
  transformed.y += sin(uDriftTime * 0.7 + aDrift.z) * aDrift.y;
}
