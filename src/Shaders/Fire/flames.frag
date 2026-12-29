uniform sampler2D uNoise;
uniform float uTime;
uniform vec3 uPale; // heart of the hottest flames
uniform vec3 uCore;
uniform vec3 uBody;
uniform vec3 uRim;
uniform vec3 uGlow;
uniform vec3 uSmoke;
uniform float uNightGlow; // glow strength at night, 1 is its daytime strength
uniform float uDaylight; // 1 by day, lower at night

varying vec2 vUv;
varying vec3 vLook;
varying vec2 vField;

#include ../Chunks/paint.glsl;
#include ../Chunks/planeNoise.glsl;

// The noise picture is faint, this stretches it to about -0.5 to 0.5
float grain(vec2 point) {
  return clamp((texture2D(uNoise, point).r - 0.534) * 2.7, -0.6, 0.6);
}

// A soft light with no edge: it has faded out well before the card ends
vec4 glowColor(vec2 point, float heat) {
  float reach = dot(point, point);
  float halo = exp(-reach * 5.5) * smoothstep(1.0, 0.3, reach) * min(heat, 1.0);
  if (halo < 0.003) discard;
  halo *= mix(uNightGlow, 1.0, uDaylight);
  return vec4(uGlow * halo * 0.11, halo * 0.06);
}

// Slightly see-through billows in the dark tone of a fire arrow's smoke, with torn edges that wear away with age
vec4 smokeColor(vec2 point, float seed, float left) {
  float life = 1.0 - left;
  vec2 space = point * 1.7 + seed * 37.0;
  float billow = planeNoise(space + life * 0.8) * 0.6 + planeNoise(space * 2.4 - life) * 0.4;
  float ragged = length(point * vec2(1.0, 1.12)) + (0.5 - billow) * 1.15;
  float body = 1.0 - smoothstep(0.3, 0.72, ragged + life * 0.22);
  float worn = smoothstep(life * 0.75 - 0.3, life * 0.75 + 0.1, billow);
  float inside = 1.0 - smoothstep(0.75, 1.0, length(point));
  float cover = body * worn * inside * smoothstep(0.0, 0.18, life) * smoothstep(0.0, 0.5, left) * 0.5;
  if (cover < 0.004) discard;
  vec3 warm = mix(uSmoke, uRim * 0.3, smoothstep(0.8, 1.0, left) * 0.35);
  float lit = clamp(billow + point.y * 0.3, 0.0, 1.0);
  vec3 color = warm * (0.55 + 1.0 * lit) * uDaylight;
  return vec4(paintColor(color) * cover, cover);
}

vec4 emberColor(vec2 point, float seed, float heat) {
  float spot = 1.0 - smoothstep(0.3, 0.42, length(point));
  float halo = max(0.0, 1.0 - length(point));
  float flicker = 0.75 + 0.25 * sin(uTime * 17.0 + seed * 40.0);
  float cover = spot * min(heat, 1.0);
  if (halo < 0.01) discard;
  vec3 color = paintColor(mix(uRim, uPale, clamp(heat * flicker, 0.0, 1.0)));
  return vec4(color * cover + uGlow * halo * halo * 0.2 * heat, cover);
}

// How deep a point is inside three tongues: round at the foot, swaying up to a sharp tip
float tongues(vec2 point, float seed) {
  float depth = -1.0;
  for (int i = 0; i < 3; i++) {
    float side = float(i) - 1.0;
    float phase = seed * 31.0 + float(i) * 2.1;
    float tall = (i == 1 ? 0.95 : 0.62) * (0.88 + 0.12 * sin(uTime * (5.0 + seed * 2.0) + phase));
    float along = point.y / tall;
    float taper = max(0.0, 1.0 - along);
    float wide = (i == 1 ? 0.46 : 0.34) * taper * sqrt(taper) * (0.75 + 2.1 * along) - max(0.0, along - 1.0) * 0.5;
    float sway = sin(point.y * 7.5 - uTime * 6.0 + phase) * 0.36 * point.y;
    float middle = side * (0.4 + 0.1 * sin(phase)) * (1.0 - along * 0.25) + sway;
    depth = max(depth, wide - abs(point.x - middle));
  }
  return depth;
}

// Fades the foot of a flame along a ragged line, so it melts into the ground instead of ending in an edge
float rootFade(vec2 point) {
  float ragged = 0.08 + point.x * point.x * 0.34 + grain(vField * vec2(0.9, 0.5)) * 0.16;
  return smoothstep(ragged - 0.12, ragged + 0.16, point.y);
}

// x: how deep inside the fire a point is, below 0 outside, y: slow shade from orange to yellow.
// Rising noise tears holes and curls out of it
vec2 fireDepth(vec2 point, float seed, float heat, bool isScrap) {
  float y = point.y;
  float climb = uTime * 0.26;
  vec2 place = vField * vec2(0.38, 0.27);
  vec2 curl = vec2(
    grain(place * 0.7 + vec2(0.0, -climb * 0.8)),
    grain(place * 0.7 + vec2(0.37, -climb * 0.8 + 0.61))
  );
  place += curl * vec2(0.13, 0.07);
  float big = grain(place * vec2(0.85, 0.6) + vec2(0.0, -climb));
  float small = grain(place * vec2(2.1, 1.5) + vec2(0.23, -climb * 1.8));
  float tiny = grain(place * vec2(4.6, 3.4) + vec2(0.71, -climb * 2.9));
  float torn = big * 0.75 + small * 0.85 + tiny * 0.42;

  float depth;
  if (isScrap) {
    depth = 0.32 - length(vec2(point.x * 1.3, (y - 0.5) * 1.9)) + torn;
  } else {
    depth = tongues(point, seed) * 1.7 + torn * mix(0.22, 0.8, smoothstep(0.05, 0.6, y));
    depth -= smoothstep(0.7, 1.0, abs(point.x)) * 0.8 + smoothstep(0.82, 0.98, y) * 1.2;
  }
  depth -= (1.0 - min(heat, 1.0)) * 0.9 + max(heat - 1.0, 0.0) * 0.12;
  return vec2(depth, big + small * 0.7 + max(heat - 1.0, 0.0) * 0.4);
}

// The red haze and orange edge, drawn for every flame before any heart, so only the whole fire has an outline
vec4 fringeColor(vec2 point, float depth, float heat) {
  vec2 edge = smoothstep(vec2(0.0), vec2(0.35), vec2(1.0 - abs(point.x), min(point.y, 1.0 - point.y) * 2.0));
  float haze = smoothstep(-0.55, 0.05, depth) * edge.x * edge.y;
  haze *= haze * min(heat, 1.0) * 0.55;
  if (haze < 0.006) discard;
  float cover = smoothstep(-0.03, 0.05, depth);
  vec3 color = mix(uRim, uBody, smoothstep(0.02, 0.13, depth));
  return mix(vec4(uGlow * 0.85 * haze, haze), vec4(paintColor(color), 1.0), cover);
}

vec4 heartColor(float depth, float shade, float y) {
  float cover = smoothstep(0.05, 0.13, depth);
  if (cover < 0.01) discard;
  float hot = shade + 0.3 - y * 0.55;
  vec3 color = mix(uBody, uCore, smoothstep(-0.25, 0.1, hot));
  color = mix(color, uPale, smoothstep(0.16, 0.42, hot));
  return vec4(paintColor(color) * cover, cover);
}

void main() {
  float layer = vLook.x;
  float seed = vLook.y;
  float heat = vLook.z;
  vec2 round = vUv * 2.0 - 1.0;
  if (layer < 0.5) {
    gl_FragColor = glowColor(round, heat);
    return;
  }
  if (layer > 4.5) {
    gl_FragColor = emberColor(round, seed, heat);
    return;
  }
  if (layer > 3.5) {
    gl_FragColor = smokeColor(round, seed, heat);
    return;
  }
  vec2 tall = vec2(round.x, vUv.y);
  vec2 fire = fireDepth(tall, seed, heat, layer > 2.5);
  float depth = fire.x;
  if (layer > 1.5 && layer < 2.5) gl_FragColor = heartColor(depth, fire.y, tall.y);
  else gl_FragColor = fringeColor(tall, depth, heat);
  if (layer < 2.5) gl_FragColor *= rootFade(tall);
  if (layer > 2.5) {
    float heart = smoothstep(0.06, 0.14, depth);
    gl_FragColor = mix(gl_FragColor, vec4(paintColor(uCore), 1.0), heart);
  }
}
