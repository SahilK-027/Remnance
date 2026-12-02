vTint = aTint;
float koiTail = clamp(-transformed.z * 0.5, 0.0, 1.0);
transformed.x += sin(transformed.z * uSwish.x + uTime * uSwish.z + aPhase) * uSwish.y * koiTail * aSwish;
