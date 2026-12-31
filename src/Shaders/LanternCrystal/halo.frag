uniform float uTime;
uniform vec4 uOutline; // half width, top, bottom, height of the widest part
uniform float uReach; // from the outline to where the glow ends
uniform float uStrength; // 0 by day
uniform float uSpread; // colour turns per metre up the crystal, matches the gem
uniform float uFlow; // colour turns per second, matches the gem

varying vec2 vAt;

void main() {
  vec2 top = vec2(0.0, uOutline.y);
  vec2 belt = vec2(uOutline.x, uOutline.w);
  vec2 tip = vec2(0.0, uOutline.z);
  float away = awayFromOutline(vAt, top, belt, tip);
  float glow = outlineGlow(vAt, away, uReach, uTime, 0.0);

  vec3 color = prism(vAt.y * uSpread - uTime * uFlow);
  gl_FragColor = glowFog(vec4(color * glow * uStrength, 0.0));
}
