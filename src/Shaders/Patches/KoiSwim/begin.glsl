vBase = aBase;
vPatch = aPatch;
transformed = vec3(
  position.x * koiAxis.x + koiOffset,
  position.y + aFin.x * aSwim.w * uSwim.z * uSwim.w,
  position.z - position.x * koiAxis.y
);
