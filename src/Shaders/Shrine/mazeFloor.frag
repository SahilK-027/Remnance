uniform sampler2D uOld; // r wall along +x from this node, g wall along -z from this node
uniform sampler2D uNew;
uniform float uSinkClock; // below 0 while still
uniform float uRiseClock;
uniform float uTime;
uniform float uFinish; // 1 once solved: the slots stay open round the wall tops and keep a soft light
uniform vec3 uColor;
uniform vec3 uHot;
uniform vec4 uLamps[MAZE_LAMPS]; // xy spot, z reach, w 0 old 1 new
varying vec2 vSpot;
varying vec3 vWorld;
#include ../Chunks/planeNoise.glsl;
#include ../Chunks/mazeMotion.glsl;

const float HALF_WIDTH = 0.8;

float wallAt(sampler2D slotMap, vec2 node, bool along) {
  if (any(lessThan(node, vec2(0.0))) || any(greaterThan(node, vec2(MAZE_CELLS)))) return 0.0;
  vec4 texel = texture2D(slotMap, (node + 0.5) / (MAZE_CELLS + 1.0));
  return along ? texel.r : texel.g;
}
float waveOf(float code) { return (code * 255.0 - 1.0) / 254.0; }

float strip(vec2 f) {
  vec2 q = vec2(-f.x, abs(f.y)) - HALF_WIDTH;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

float square(vec2 f, float size) {
  vec2 q = abs(f) - size;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  return d < 0.0 ? d * HALF_WIDTH / size : d;
}

vec2 slots(sampler2D slotMap, vec2 spot, float isNew) {
  vec2 grid = vec2(spot.x, -spot.y) / MAZE_CELL + MAZE_CELLS * 0.5;
  vec2 node = floor(grid + 0.5);
  vec2 f = (grid - node) * MAZE_CELL;
  vec2 best = vec2(40.0, 0.0);
  float right = wallAt(slotMap, node, true);
  float left = wallAt(slotMap, node - vec2(1.0, 0.0), true);
  float up = wallAt(slotMap, node, false);
  float down = wallAt(slotMap, node - vec2(0.0, 1.0), false);
  float d;
  if (right > 0.0) { d = strip(f); if (d < best.x) best = vec2(d, waveOf(right)); }
  if (left > 0.0) { d = strip(vec2(-f.x, f.y)); if (d < best.x) best = vec2(d, waveOf(left)); }
  if (up > 0.0) { d = strip(f.yx); if (d < best.x) best = vec2(d, waveOf(up)); }
  if (down > 0.0) { d = strip(vec2(-f.y, f.x)); if (d < best.x) best = vec2(d, waveOf(down)); }
  float pier = texture2D(slotMap, (node + 0.5) / (MAZE_CELLS + 1.0)).b;
  bool isInner = (f.x > 0.0 ? right : left) > 0.0 && (f.y > 0.0 ? up : down) > 0.0;
  if (pier > 0.0 && !isInner) { d = square(f, 1.0); if (d < best.x) best = vec2(d, waveOf(pier)); }
  int first = isNew > 0.5 ? MAZE_LAMPS / 2 : 0;
  for (int i = 0; i < MAZE_LAMPS / 2; i++) {
    vec4 lamp = uLamps[first + i];
    if (lamp.z <= 0.0) continue;
    float wave = min(length(lamp.xy) / MAZE_REACH, 1.0);
    float size = lamp.z;
    if (uFinish > 0.5) size *= 1.0 - smoothstep(0.0, 0.5, uSinkClock - (1.0 - wave) * MAZE_SINK_SPREAD - MAZE_SINK_TIME);
    if (size < 0.01) continue;
    d = length(spot - lamp.xy) - size;
    if (d < best.x) best = vec2(d, wave);
  }
  return best;
}

struct Slot { float open; float line; float heat; float cap; };

vec4 draw(sampler2D slotMap, Slot slot, float edge, float isNew, vec2 grain) {
  if (slot.line + slot.heat <= 0.002) return vec4(0.0);
  float d = edge + (1.0 - slot.open) * (HALF_WIDTH - 0.015);
  float torn = d + (grain.x - 0.5) * 0.05;
  float pixel = max(max(fwidth(vSpot.x), fwidth(vSpot.y)), 0.004);
  float spill = exp(-max(d, 0.0) * 2.6) * 0.2 + exp(-max(d, 0.0) * 9.0) * 0.34;
  spill *= 0.75 + 0.5 * grain.y;
  float lip = smoothstep(0.045 + pixel, 0.0, abs(torn));
  vec3 light = uColor * spill * slot.heat + mix(uColor, uHot, 0.55) * lip * slot.line * 1.25;
  float inside = smoothstep(pixel, -pixel, d) * smoothstep(0.0, 0.12, slot.open);
  if (inside > 0.0) {
    vec3 ray = normalize(vWorld - cameraPosition);
    vec2 slide = ray.xz / max(-ray.y, 0.12);
    float perMetre = max(length(slide), 0.001);
    float deep = 0.0;
    float room = -d;
    for (int i = 0; i < 5; i++) {
      if (uFinish > 0.5) break;
      deep += room / perMetre;
      if (deep > 2.1 || room < 0.01) break;
      room = max(-(slots(slotMap, vSpot + slide * deep, isNew).x + (1.0 - slot.open) * (HALF_WIDTH - 0.015)), 0.0);
    }
    float hit = clamp(deep / 2.1, 0.0, 1.0);
    float side = 1.0 - smoothstep(0.9, 1.0, hit);
    vec3 stone = vec3(0.05, 0.062, 0.045) * pow(1.0 - hit, 1.6) * (0.7 + 0.6 * grain.x);
    vec3 well = uColor * (0.02 + 0.13 * hit * hit) * (0.3 + 1.4 * grain.y);
    vec3 deepLook = mix(well, stone + uColor * hit * hit * 0.07, side);
    deepLook = mix(deepLook, vec3(0.1, 0.12, 0.085) * (0.7 + 0.6 * grain.x), slot.cap);
    if (uFinish > 0.5) deepLook = mix(deepLook, uColor * (0.16 + 0.2 * grain.y) * slot.heat, slot.cap);
    return vec4(light * (1.0 - inside * 0.8) + deepLook * inside * slot.line, inside * slot.line);
  }
  return vec4(light, 0.0);
}

void main() {
  float near = clamp(length(vSpot) / MAZE_REACH, 0.0, 1.0);
  vec2 grain = vec2(planeFbm(vSpot * 5.0), planeFbm(vSpot * 1.3 + vec2(uTime * 0.25, -uTime * 0.18)));
  vec4 result = vec4(0.0);

  if (uSinkClock >= 0.0) {
    vec2 slotAt = slots(uOld, vSpot, 0.0);
    float start = (1.0 - slotAt.y) * MAZE_SINK_SPREAD;
    float local = uSinkClock - start;
    float moved = sinkEase(clamp(local / MAZE_SINK_TIME, 0.0, 1.0));
    float after = max(local - MAZE_SINK_TIME, 0.0);
    Slot old;
    old.open = (1.0 - smoothstep(0.0, 0.42, after)) ;
    float cool = exp(-max(after - 0.3, 0.0) * 4.5);
    float on = smoothstep(-0.12, 0.12, local);
    old.line = on * cool;
    old.heat = on * cool * (0.55 + 0.45 * moved);
    old.cap = smoothstep(6.7, 7.0, moved * MAZE_DEPTH) * exp(-max(moved * MAZE_DEPTH - 7.0, 0.0) * 8.0) * exp(-after * 9.0);
    if (uFinish > 0.5) {
      float still = smoothstep(0.0, 1.1, local - MAZE_SINK_TIME * 0.8);
      float ring = fract(near * 0.8 - uTime * 0.16);
      float wave = smoothstep(0.72, 0.95, ring) * smoothstep(1.0, 0.95, ring);
      old.open = mix(1.0, 0.95, still);
      old.line = on * mix(1.0, 0.2 + 0.2 * wave, still);
      old.heat = on * mix(1.0, 0.17 + 0.2 * wave, still);
      old.cap = smoothstep(0.7, 1.0, moved);
    }
    result = draw(uOld, old, slotAt.x, 0.0, grain);
  }

  if (uRiseClock > -MAZE_TRACE_LEAD - MAZE_TRACE_SPREAD) {
    float reached = uRiseClock + MAZE_TRACE_LEAD - near * MAZE_RISE_SPREAD;
    vec2 slotAt = slots(uNew, vSpot, 1.0);
    float local = uRiseClock - slotAt.y * MAZE_RISE_SPREAD;
    float moved = clamp(local / MAZE_RISE_TIME, 0.0, 1.0);
    float head = exp(-pow(reached * 9.0, 2.0));
    float settled = max(local - MAZE_RISE_TIME, 0.0);
    float on = smoothstep(0.0, 0.1, reached);
    float cool = exp(-settled * 2.6);
    Slot fresh;
    fresh.open = smoothstep(-0.2, 0.08, local);
    fresh.line = max(on, head) * cool;
    fresh.heat = (on * (0.4 + 0.6 * smoothstep(-0.2, 0.1, local)) + head * 1.4) * cool * mix(1.0, 0.75, moved);
    fresh.cap = 0.0;
    vec4 drawn = draw(uNew, fresh, slotAt.x, 1.0, grain);
    result = drawn + result * (1.0 - drawn.a);
  }
  if (max(result.a, max(result.r, result.g)) < 0.0004) discard;
  gl_FragColor = result;
  #include <colorspace_fragment>
}
