if (uBurn > 0.001) {
  float burnField = burnNoise(vBurnPosition * uBurnShape.y) * 0.7 + burnNoise(vBurnPosition * uBurnShape.y * 2.7) * 0.3;
  float burnLeft = burnField - uBurn * (1.0 + uBurnShape.x * 2.0) + uBurnShape.x;
  if (burnLeft < 0.0) discard;
  float burnEdge = 1.0 - smoothstep(0.0, uBurnShape.x, burnLeft);
  vec3 burnGlow = mix(uBurnTheme, uBurnHot, smoothstep(0.55, 1.0, burnEdge));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, burnGlow * uBurnShape.z, burnEdge * burnEdge); // replace, not add: adding onto skin and cloth ran the edge to white
}
