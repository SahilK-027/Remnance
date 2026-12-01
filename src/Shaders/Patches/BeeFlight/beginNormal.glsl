float wingSide = sign(position.x);
float flapAngle = sin(uTime * uFlapFrequency + float(gl_InstanceID) * 2.399) * uFlapAngle * aWingMask.r * wingSide;
objectNormal = rotateWing(objectNormal, flapAngle, 0.0);
