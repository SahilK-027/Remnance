if (uFireLight > 0.001) {
  vec3 lit = gl_FragColor.rgb * vec3(1.4, 0.84, 0.46) + vec3(0.07, 0.018, 0.001);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, lit, uFireLight * 0.75);
}
if (uHurt > 0.001) {
  float hurtTone = 0.03 + dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  vec3 hurtBody = uHurtColor * hurtTone * 2.5;
  gl_FragColor.rgb = mix(gl_FragColor.rgb, hurtBody, uHurt);
}
