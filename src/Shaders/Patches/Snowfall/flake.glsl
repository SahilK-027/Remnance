float flakeRadius = length(gl_PointCoord - 0.5) * 2.0;
float flakeAlpha = flakeRadius < 0.5
  ? mix(1.0, 0.6, flakeRadius * 2.0)
  : mix(0.6, 0.0, clamp(flakeRadius * 2.0 - 1.0, 0.0, 1.0));
diffuseColor.a *= flakeAlpha;
