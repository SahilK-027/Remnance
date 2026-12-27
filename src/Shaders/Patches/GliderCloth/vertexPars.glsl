uniform vec3 uClothWind; // flow travelled, billow, flutter

// cloth height above the grip bar at a point seen from above, fitted to the model
float clothSurface(vec2 p) {
  float across = p.x * p.x;
  float along = p.y;
  return 0.192 - 0.334 * across +
    along * (-0.563 + 1.05 * across + along * (-0.47 + 1.488 * along));
}

// 0 on the wood frame, 1 at the free rear hem
float clothLooseness(vec3 p) {
  float behindArc = p.z + 0.37 - 0.7 * p.x * p.x;
  float aboveBar = smoothstep(-0.11, -0.06, p.y - clothSurface(p.xz));
  float offPosts = smoothstep(0.05, 0.25, distance(vec2(abs(p.x), p.z), vec2(0.58, 0.0)));
  return smoothstep(0.05, 0.5, behindArc) * aboveBar * mix(0.25, 1.0, offPosts);
}

float clothLift(vec2 p, float loose) {
  float flow = uClothWind.x;
  float swell = 0.6 + 0.4 * sin(flow * 0.23 + p.x * 1.6) * sin(flow * 0.09 + 1.0);
  float billow = 4.0 * loose * (1.0 - loose) * 0.7 + loose * 0.3;
  float ripple =
    sin(p.y * 11.0 - flow + p.x * 2.6) * 0.65 +
    sin(p.y * 8.0 - flow * 0.71 - p.x * 5.2 + 1.7) * 0.45;
  return uClothWind.y * swell * billow + uClothWind.z * ripple * loose * loose;
}
