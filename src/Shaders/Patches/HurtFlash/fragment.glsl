if (uHurt > 0.001) {
  float hurtRim = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.0);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uHurtColor * (0.8 + 0.7 * hurtRim), uHurt);
}
