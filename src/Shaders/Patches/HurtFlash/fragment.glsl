if (uFireLight > 0.001) {
  vec3 lit = gl_FragColor.rgb * vec3(1.4, 0.84, 0.46) + vec3(0.07, 0.018, 0.001);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, lit, uFireLight * 0.75);
}
if (uHurt > 0.001) {
  float hurtRim = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.0);
  float hurtTone = smoothstep(0.02, 0.45, dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
  vec3 hurtBody = mix(uHurtColor, uHurtLight, hurtTone) * (0.9 + 0.9 * hurtRim);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, hurtBody, uHurt);
}
