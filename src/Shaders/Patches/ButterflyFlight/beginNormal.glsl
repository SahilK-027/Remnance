float flightTime = uTime * aFlight.y + aFlight.x;
float sideTime = uTime * aFlight.y * 1.31 + aFlight.x * 0.7;
vec3 flightOffset = butterflyPath(flightTime, sideTime, aFlight.z, aFlight.w);
vec3 flightAhead = butterflyPath(flightTime + 0.05, sideTime + 0.05 * 1.31, aFlight.z, aFlight.w);
float flightYaw = atan(flightAhead.x - flightOffset.x, flightAhead.z - flightOffset.z);
vec2 flee = fleeDirection(instanceMatrix[3].xz, uPlayerPosition.xz, aFlight.x) * aFear.x * uScareDistance;
flightOffset += vec3(flee.x, aFear.x * uScareHeight, flee.y);
float flapAngle = sin(uTime * aWing.y + aWing.x) * uFlapAngle * aWingMask * sign(position.x);
objectNormal = rotateYaw(rotateWing(objectNormal, flapAngle, 0.0), flightYaw);

int palette = int(aWing.z);
vWingUv = uv;
vWingColor = hslToRgb(uWingColors[palette] + vec3(0.0, 0.0, (aWing.w - 0.5) * 0.08));
vMarkColor = hslToRgb(uMarkColors[palette]);
vPattern = vec4(
  mod(aWing.z, 5.0),
  aWing.w,
  aWing.z / float(PALETTE_COUNT),
  mod(aWing.z * 7.0 + 3.0, 13.0) / 13.0
);
