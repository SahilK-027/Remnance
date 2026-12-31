uniform float uTime;
uniform float uReach; // from the outline to where the glow ends
uniform float uStrength;

varying vec2 vAt;
varying float vPhase;
varying float vTake;
flat varying vec4 vOutline;
flat varying int vRegion;

const float RED_LIFT = 0.025; // pale floor under red, any less and a dark ring shows
const float RED_FULL = 0.07; // red this bright loses the floor, so it turns crimson

vec3 liftRed(vec3 light) {
  float strong = light.r / RED_FULL;
  float lift = RED_LIFT * (1.0 - exp(-light.r * 36.0)) * exp(-strong * strong);
  return max(light, vec3(0.0, lift, lift * 0.8));
}

float awayFromCrystal() {
  vec2 top = vec2(0.0, vOutline.y - 0.06);
  vec2 belt = vec2(vOutline.x * 0.6, vOutline.w);
  vec2 tip = vec2(0.0, vOutline.z + 0.08);
  return awayFromOutline(vAt, top, belt, tip);
}

float takenStrength() {
  float swell = 1.0 + 1.8 * sin(min(vTake * 1.2, 1.0) * PI);
  float line = meltLine(vTake);
  float unmelted = smoothstep(line - 0.22, line + 0.12, vAt.y);
  return swell * (1.0 - smoothstep(0.5, 1.0, vTake)) * mix(1.0, unmelted, smoothstep(0.05, 0.25, vTake));
}

void main() {
  float time = uTime + vPhase;
  float away = awayFromCrystal();
  float strength = uStrength * (0.93 + 0.07 * sin(time * 2.0)) * takenStrength();
  float glow = outlineGlow(vAt, away, uReach, time, vPhase * 3.7) * strength;

  vec3 color = mix(palette(vRegion, GLOW), palette(vRegion, TIP), outlineRim(away) * 0.22);
  vec3 light = fadeGlow(vec4(color * glow, 0.0)).rgb;
  bool isRed = color.r > max(color.g, color.b);
  gl_FragColor = vec4(isRed ? liftRed(light) : liftGlow(light), 0.0);
}
