#ifndef GLOW_FLOOR
#define GLOW_FLOOR 0.9 // share of a faint glow that every channel gets, or Neutral tone mapping darkens the other two
#define GLOW_FLOOR_RED 0.5 // red gets less of it, so blue glows keep a clean blue rim
#define GLOW_FLOOR_MOST 0.025 // the floor levels off here and never falls, below 0.02 a dark ring shows

vec3 liftGlow(vec3 light) {
  float peak = max(light.r, max(light.g, light.b));
  float lift = GLOW_FLOOR_MOST * (1.0 - exp(-peak * GLOW_FLOOR / GLOW_FLOOR_MOST));
  return max(light, vec3(lift * GLOW_FLOOR_RED, lift, lift));
}

vec4 liftGlow(vec4 glow) {
  return vec4(liftGlow(glow.rgb * glow.a) / max(glow.a, 1e-4), glow.a);
}

#endif
