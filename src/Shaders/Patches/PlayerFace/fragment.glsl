float faceShare = step(0.02, vFace.z) * clamp(vFace.w / 0.15, 0.0, 1.0);
vec4 eyesInk = facePart(uEyesBox, EYES_CELL, 0.0, uFaceCells.x);
vec4 mouthInk = facePart(uMouthBox, MOUTH_CELL, MOUTH_START, uFaceCells.y);
float irisGold = max(min(eyesInk.r, eyesInk.g) - eyesInk.b, 0.0);
eyesInk.rgb = max(eyesInk.rgb + irisGold * (uEyeTint - vec3(1.0, 1.0, 0.0)), 0.0);
eyesInk.rgb = mix(eyesInk.rgb, uFaceGlow.rgb, uFaceGlow.a);
diffuseColor.rgb = mix(diffuseColor.rgb, eyesInk.rgb, eyesInk.a * faceShare);
diffuseColor.rgb = mix(diffuseColor.rgb, mouthInk.rgb, mouthInk.a * faceShare * (1.0 - uFaceGlow.a));
