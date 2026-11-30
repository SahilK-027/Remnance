if (vLodVisibility < 0.999) {
  float ignNoise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float threshold = mix(ignNoise, 1.0 - ignNoise, vLodFadingOut);
  if (vLodVisibility < threshold) discard;
}
