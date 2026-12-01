vec2 wingPoint = vec2(abs(vWingUv.x - 0.5) * 2.0, vWingUv.y);
float edgeFade = smoothstep(0.0, 0.06, wingPoint.x) * smoothstep(1.0, 0.92, wingPoint.x)
  * smoothstep(0.0, 0.04, vWingUv.y) * smoothstep(1.0, 0.94, vWingUv.y);
diffuseColor.rgb = sRGBTransferEOTF(vec4(wingPattern(wingPoint), 1.0)).rgb;
diffuseColor.a *= edgeFade * uFade;
