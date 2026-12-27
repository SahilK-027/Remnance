attribute vec4 aHair; // share down a front strand, looseness of the other hair, two unused

uniform vec3 uHairMid[2]; // left strand, right strand
uniform vec3 uHairTip[2];
uniform vec3 uHairBack;
uniform vec2 uHairWave; // height, phase

vec3 hairOffset(vec3 rest) {
  int side = rest.x > 0.0 ? 0 : 1;
  float along = aHair.x;
  float root = smoothstep(0.0, 0.18, along);
  vec3 strand = uHairMid[side] * (4.0 * along * (1.0 - along)) +
    uHairTip[side] * (along * (2.0 * along - 1.0));

  float around = atan(rest.x, -rest.z);
  float ripple = uHairWave.x * sin(3.2 * around - 16.0 * rest.y + uHairWave.y);
  vec3 outward = vec3(rest.x, 0.0, rest.z) / max(length(rest.xz), 1e-4);
  return strand * root + (uHairBack + outward * ripple) * aHair.y;
}
