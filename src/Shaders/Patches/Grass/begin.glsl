#include <begin_vertex>

float cameraAngle = atan(centerWorld.z - cameraPosition.z, centerWorld.x - cameraPosition.x) - 1.5707963267948966;
transformed.x *= mix(uMeadowWidth.x, uMeadowWidth.y, meadowEffect);
transformed.xz = rotateUV(transformed.xz, cameraAngle, vec2(0.0));
transformed += centerWorld;
transformed.y = centerWorld.y + (transformed.y - centerWorld.y) * heightMul;

{
  float leanAngle = field2.x;
  float tipHeight = transformed.y - centerWorld.y;
  float arch = position.y / max(bladeHeight, 1e-4);
  arch *= arch;
  vec2 fieldDirection = vec2(cos(leanAngle), sin(leanAngle));
  float tuftLength = length(tuft);
  vec2 fanDirection = tuftLength > 1e-5 ? tuft / tuftLength : fieldDirection;
  vec2 leanDirection = mix(fieldDirection, fanDirection, uTuftFan);
  leanDirection /= max(length(leanDirection), 1e-4);
  float leanShare = tipHeight * arch * uMeadowLean * mix(0.35, 1.0, meadowEffect);
  transformed.xz += leanDirection * leanShare;
  transformed.y -= leanShare * 0.55;
}

float bladeVariation = fract(sin(bladeHeight * 17.31) * 43758.5453);
vTip = position.y / max(bladeHeight, 1e-4);
float sheen = clamp(windMagnitude * 0.35, 0.0, 1.0);
vSide = abs(position.x) / max(uBladeHalfW, 1e-4);
vEdge = smoothstep(uGrassFadeRadius * 0.5, uGrassFadeRadius, discDistance);

if (bladeVisible) {
  vec3 bladeColor = mix(uGrassColorDark, uGrassColorLight, field3.x);
  vec3 paintColor = mix(uPaintColor1, uPaintColor2, field3.x);
  vec3 driftWarm = mix(vec3(1.10, 1.04, 0.80), vec3(1.12, 0.80, 0.66), uDriftRusset);
  vec3 driftCool = mix(vec3(0.88, 1.0, 1.08), vec3(0.86, 1.06, 0.74), uDriftRusset);
  float driftAmount = uDriftStrength * mix(uSeasonTint, 1.0, uDriftRusset);
  vec3 meadowTint = mix(vec3(1.0), mix(vec3(1.10, 1.04, 0.80), vec3(0.93, 0.98, 0.95), rawMeadow), uMeadowTint * uSeasonTint);
  vec3 driftTint = mix(vec3(1.0), mix(driftWarm, driftCool, drift), driftAmount);
  vPaintColor = paintColor * meadowTint * driftTint;
  bladeColor *= 0.86 + 0.28 * bladeVariation;
  float dryPick = step(1.0 - uSeasonDry, fract(bladeVariation * 13.7));
  bladeColor *= mix(vec3(1.0), vec3(1.22, 1.04, 0.58), dryPick * 0.6);
  bladeColor *= 0.92 + sheen * 0.2;
  vBladeColor = bladeColor;
  vBladeTint = meadowTint * driftTint;
}

if (!bladeVisible) {
  transformed = vec3(0.0, -1000.0, 0.0);
} else {
  transformed = mix(centerWorld, transformed, discScale);
  if (windMagnitude > 0.001) transformed = centerWorld + windRotation * (transformed - centerWorld);
  if (pushMagnitude > 0.001) transformed = centerWorld + rotateAxis(pushAxis, pushBend) * (transformed - centerWorld);
}
