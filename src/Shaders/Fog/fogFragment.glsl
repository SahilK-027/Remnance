#ifdef USE_FOG
{
  if (uPoisonZoneCount > 0) {
    float poison = 0.0;
    for (int i = 0; i < MAX_POISON_ZONES; i++) {
      if (i >= uPoisonZoneCount) break;
      vec4 zone = uPoisonZones[i];
      float distanceToZone = distance(vFogWorldPosition, zone.xyz);
      poison = max(poison, uPoisonZoneStrength[i] * (1.0 - smoothstep(zone.w * 0.3, zone.w, distanceToZone)));
    }
    if (poison > 0.001) {
      float poisonLuminance = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, uPoisonTint * (poisonLuminance + 0.12), poison);
    }
  }

  if (uCanopyAmount > 0.001) {
    vec4 cover = texture2D(uCanopyTex, vFogWorldPosition.xz / (uCanopyHalf * 2.0) + 0.5);
    float roof = smoothstep(0.2, 0.65, cover.b) * smoothstep(0.25, 0.7, cover.r) * uCanopyAmount;
    if (roof > 0.001) {
      float above = vFogWorldPosition.y - cover.a * uCanopyMaxH;
      roof *= 1.0 - smoothstep(uCanopyTop * 0.5, uCanopyTop, above);
      vec2 q = vFogWorldPosition.xz * uCanopyFleckScale;
      float noise = canopyNoise(q + vec2(uCanopyTime * 0.05, uCanopyTime * 0.03)) * 0.6
                  + canopyNoise(q * 2.3 - vec2(uCanopyTime * 0.04, -uCanopyTime * 0.02)) * 0.4;
      float fleck = smoothstep(0.64, 0.72, noise);
      float fleckLight = min(1.0 + uCanopyFleck, 1.0 / max(uCanopyDim, 0.01));
      gl_FragColor.rgb *= mix(1.0, mix(1.0 - uCanopyShade, fleckLight, fleck), roof);
    }
  }

  #ifdef FOG_PER_VERTEX
  vec4 fogA = vFogA;
  vec4 fogB = vFogB;
  #else
  vec4 fogA;
  vec4 fogB;
  fogTerms(vFogWorldPosition, fogA, fogB);
  #endif

  if (fogA.a > 0.0 || fogA.r + fogA.g + fogA.b > 0.0) {
    float luminance = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(luminance), fogA.a * uFogAerialDesat);
    gl_FragColor.rgb = gl_FragColor.rgb * (1.0 - fogA.a) + fogA.rgb;
  }
  if (fogB.a > 0.0) {
    float luminance = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(luminance), fogB.a * 0.6);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogB.rgb, fogB.a);
  }
}
#endif
