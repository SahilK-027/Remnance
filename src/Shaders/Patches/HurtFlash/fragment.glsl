if (uFireLight > 0.001) {
  vec3 lit = gl_FragColor.rgb * vec3(1.4, 0.84, 0.46) + vec3(0.07, 0.018, 0.001);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, lit, uFireLight * 0.75);
}
if (uHurt > 0.001) {
  float hurtRim = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.0);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uHurtColor * (0.8 + 0.7 * hurtRim), uHurt);
}
