vec3 flightOffset;
float flightYaw;
fireflyMotion(flightOffset, flightYaw);
float wingSide = sign(position.x);
float flapAngle = sin(uTime * uFlapFrequency + aGlow.x) * uFlapAngle * aWingMask.r * wingSide;
float coverAngle = uCoverAngle * aWingMask.g * wingSide;
objectNormal = rotateYaw(rotateWing(rotateWing(objectNormal, flapAngle, 0.0), coverAngle, 0.0), flightYaw);
vGlow = fireflyGlow();
vLanternReach = 1.0 - smoothstep(0.0, uSelfLightReach, distance(position, uLanternOffset));
