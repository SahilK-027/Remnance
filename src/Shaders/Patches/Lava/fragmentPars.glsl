varying vec3 vLavaPosition;
varying vec2 vLavaPour; // x across the pour, -1 to 1; y m along it from the mouth
uniform float uLavaTime; // s
uniform float uLavaCell; // m, size of the rock islands and melt swirls
uniform float uLavaCrust; // 0 to 1, higher leaves fewer rock islands
uniform float uLavaFlow; // m/s the surface drifts
uniform float uLavaFall; // m/s the pours fall
uniform float uLavaRelief; // bump height of the rocks and ripples
uniform float uLavaGlowCut; // glow layer: melt brightness below this adds nothing
uniform float uLavaGlowGain; // glow layer: strength of what it adds
uniform float uLavaBoil; // rate the melt churns in place and bubbles rise
uniform vec3 uLavaHot; // melt core, linear, above 1 so it blooms
uniform vec3 uLavaWarm; // melt body
uniform vec3 uLavaRock; // rock island albedo
uniform float uLavaRim; // glow on the rock edges
uniform vec3 uLavaDeep; // cooler red melt in the troughs

vec2 lavaHash(vec2 cell) {
  vec2 p = vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453);
}

float lavaNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = lavaHash(i).x;
  float b = lavaHash(i + vec2(1.0, 0.0)).x;
  float c = lavaHash(i + vec2(0.0, 1.0)).x;
  float d = lavaHash(i + vec2(1.0, 1.0)).x;
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float lavaFbm(vec2 p) {
  float sum = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += amplitude * lavaNoise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    amplitude *= 0.5;
  }
  return sum;
}

vec3 lavaCells(vec2 p, float time) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  float nearest = 8.0;
  float second = 8.0;
  vec2 id = vec2(0.0);
  for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) {
      vec2 offset = vec2(float(x), float(y));
      vec2 seed = lavaHash(cell + offset);
      vec2 point = offset + 0.5 + 0.35 * sin(time * 0.15 + 6.2831 * seed);
      float distance = length(point - f);
      if (distance < nearest) {
        second = nearest;
        nearest = distance;
        id = cell + offset;
      } else if (distance < second) {
        second = distance;
      }
    }
  return vec3(second - nearest, lavaHash(id + 17.0).x, nearest);
}

vec3 lavaBump(vec3 surfaceNormal, float height) {
  vec3 sigmaX = dFdx(-vViewPosition);
  vec3 sigmaY = dFdy(-vViewPosition);
  vec3 r1 = cross(sigmaY, surfaceNormal);
  vec3 r2 = cross(surfaceNormal, sigmaX);
  float det = dot(sigmaX, r1);
  vec3 grad = sign(det) * (dFdx(height) * r1 + dFdy(height) * r2);
  return normalize(abs(det) * surfaceNormal - grad);
}
