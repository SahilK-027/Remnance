float clothLoose = clothLooseness(position);
if (clothLoose > 0.0) {
  const float reach = 0.03;
  float here = clothLift(position.xz, clothLoose);
  vec2 slope = vec2(
    clothLift(position.xz + vec2(reach, 0.0), clothLoose) - here,
    clothLift(position.xz + vec2(0.0, reach), clothLoose) - here
  ) / reach;
  objectNormal = normalize(objectNormal - vec3(slope.x, 0.0, slope.y) * objectNormal.y);
}
