float koiSpan = 0.5 - position.z / uSwim.w;
float koiWave = 6.2831853 * uSwim.x;
float koiAngle = aSwim.x - koiWave * koiSpan;
float koiSway = uSwim.y * aSwim.y;
float koiReach = 0.2 - 0.8 * koiSpan + 1.6 * koiSpan * koiSpan;
float koiCurve = aSwim.z * position.z / uSwim.w;
float koiOffset = uSwim.w * koiSway * koiReach * sin(koiAngle) + 0.5 * koiCurve * position.z;
float koiSlope = koiCurve - koiSway * ((3.2 * koiSpan - 0.8) * sin(koiAngle) - koiWave * koiReach * cos(koiAngle));
vec2 koiAxis = vec2(1.0, koiSlope) / sqrt(1.0 + koiSlope * koiSlope);
objectNormal.xz = vec2(
  koiAxis.x * objectNormal.x + koiAxis.y * objectNormal.z,
  koiAxis.x * objectNormal.z - koiAxis.y * objectNormal.x
);
