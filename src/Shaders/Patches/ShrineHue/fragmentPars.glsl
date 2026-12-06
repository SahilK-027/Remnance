uniform vec2 uShrineHue; // x albedo hue, y glow hue, 0 to 1
uniform vec2 uShrineHueBand; // saturation over which the shift fades in

vec3 shrineHue(vec3 linearColor, float hue) {
  vec3 color = sRGBTransferOETF(vec4(linearColor, 1.0)).rgb;
  float high = max(color.r, max(color.g, color.b));
  float low = min(color.r, min(color.g, color.b));
  float saturation = high > 0.0 ? (high - low) / high : 0.0;
  vec3 wheel = clamp(abs(fract(hue + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
  vec3 turned = high * mix(vec3(1.0), wheel, saturation);
  float amount = smoothstep(uShrineHueBand.x, uShrineHueBand.y, saturation);
  return sRGBTransferEOTF(vec4(mix(color, turned, amount), 1.0)).rgb;
}
