uniform sampler2D uFoamWeb; // distance from a foam strand, 0 on it, 1 mid hole; r wide holes, g small ones
uniform sampler2D uWaveNoise;
uniform float uShoreSeconds;
uniform float uWaveTime; // for one wave: comes in to 0.42, climbs to 0.60, flows back to 1
uniform vec2 uSeaEdge; // from the island centre where river shore ends and sea shore begins

struct SeaPoint {
  vec2 place;
  vec2 dx; // screen steps of place, taken outside every branch
  vec2 dy;
  vec2 lobes;
  float grain;
  float around; // angle round the island
  float clock;
  float shore; // up the sand, below 0 out in the water
  float pixel; // of shore one pixel covers
};

float seaShare(vec2 place) {
  return smoothstep(uSeaEdge.x, uSeaEdge.y, length(place));
}

vec2 seaNoise(vec2 place, vec2 dx, vec2 dy, float scale, float drift) {
  return textureGrad(uWaveNoise, place * scale + uShoreSeconds * drift, dx * scale, dy * scale).rg;
}

float seaClock(vec2 lobes, float around) {
  float swell = 0.55 * sin(uShoreSeconds * 0.31) + 0.35 * sin(uShoreSeconds * 0.47);
  float bend = 0.20 * sin(around * 41.0 + uShoreSeconds * 0.05) + 0.07 * sin(around * 97.0 - uShoreSeconds * 0.07);
  return bend + (uShoreSeconds + swell) / uWaveTime + (lobes.y - 0.5) * 0.55;
}

SeaPoint seaPoint(vec2 place, vec2 dx, vec2 dy, float shore, float pixel) {
  vec2 lobes = seaNoise(place, dx, dy, 0.021, 0.0006);
  float grain = seaNoise(place, dx, dy, 0.55, 0.004).r;
  float around = atan(place.y, place.x);
  return SeaPoint(place, dx, dy, lobes, grain, around, seaClock(lobes, around), shore, pixel);
}

vec2 seaWebAt(SeaPoint point, float carried) {
  float radius = max(length(point.place), 1.0);
  vec2 along = point.place * (1.8 - 336.0 / radius) + point.place / radius * carried;
  return along * 0.125 + (point.lobes - 0.5) * 0.45 + (point.grain - 0.5) * 0.045;
}

float seaSize(float id, float side, float around) {
  float stretch = sin(around * 89.0 + id * 2.4) * 0.55 + sin(around * 147.0 - id * 1.7) * 0.45;
  return clamp(0.25 + 0.75 * fract(id * 0.6180) + (side - 0.5) * 0.4 + stretch * 0.4, 0.2, 1.0);
}

float seaPhase(float raw, float id) {
  return raw + (fract(id * 0.7548 + 0.31) - 0.5) * 0.10 * sin(raw * 3.14159);
}

float seaTop(float side, float size) {
  return max(mix(0.75, 2.0, size) + (side - 0.5) * 4.2 * mix(0.25, 0.75, size), 0.5);
}

// x = m up the sand the water's edge has got, y = its highest, z = share climbed, w = share flowed back
vec4 seaFront(float wave, float side, float size) {
  float bend = (side - 0.5) * 4.2;
  float come = clamp(wave * 2.381, 0.0, 1.0);
  float run = clamp((wave - 0.42) * 5.556, 0.0, 1.0);
  run *= 2.0 - run;
  float back = clamp((wave - 0.60) * 2.5, 0.0, 1.0);
  back *= back * (3.0 - 2.0 * back);
  float top = seaTop(side, size);
  float swimming = mix(mix(-4.6, -9.2, size), -0.5, come) + bend * 0.45;
  return vec4(mix(mix(swimming, top, run), -1.5, back), top, run, back);
}

float seaWave(SeaPoint point, vec4 front, float wave, float side, float size) {
  float behind = front.x - point.shore;
  if (behind < -0.8 || behind > 5.2) return 0.0;
  float run = front.z;
  float back = front.w;
  float come = clamp(wave * 2.381, 0.0, 1.0);
  float grain = point.grain - 0.5;

  float grown = smoothstep(0.12, 0.72, come + (side - 0.5) * 0.5) * mix(smoothstep(0.22, 0.5, size), 1.0, run);
  float body = mix(0.10 + 0.34 * grown, 0.10, run) * (0.75 + point.grain * 0.7) * mix(0.5, 1.15, size);
  float crest = 1.0 - abs(behind - body) / body + grain * (1.1 + (1.0 - grown) * 2.2) - (1.0 - grown) * 2.1 - back * 14.0;
  crest = clamp(crest / clamp(point.pixel / body, 0.02, 0.6) * 0.5 + 0.5, 0.0, 1.0);

  float near = smoothstep(0.66, 1.0, come);
  if (near <= 0.0 || behind < 0.0) return crest;

  float reach = (1.1 + 2.3 * run + 1.2 * back) * mix(0.6, 1.1, size);
  float loose = smoothstep(0.0, 0.16, back);
  float gone = smoothstep(0.66, 1.0, wave);
  float net = (0.44 - 0.14 * run) * grown * (1.0 - clamp(behind / reach, 0.0, 1.0) * 0.8) * (1.0 - gone * 0.75);
  net *= mix(1.0, smoothstep(0.0, 1.2, behind), loose);
  net += grain * 0.24 * (0.4 + back) * grown - gone * gone * 0.22 - (1.0 - near) * 0.6;
  net -= loose * 0.22 * (1.0 - smoothstep(0.0, 0.6, behind + grain * 1.2));

  vec2 dx = point.dx * 0.16;
  vec2 dy = point.dy * 0.16;
  vec2 web = textureGrad(uFoamWeb, seaWebAt(point, front.x * 0.8 - behind * 0.9 * back), dx, dy).rg;
  float soft = clamp((abs(dx.x) + abs(dx.y) + abs(dy.x) + abs(dy.y)) * 70.0, 0.02, 0.6);
  float strands = max(net - web.x, net * 0.62 - web.y - back * 0.30) * 6.0;
  strands = clamp(strands / soft * 0.5 + 0.5, 0.0, 1.0) * clamp((reach - behind) * 3.0, 0.0, 1.0);
  return max(crest, strands * (0.94 - 0.55 * back));
}

float seaWaterFoam(SeaPoint point) {
  if (point.shore < -10.5) return 0.0;
  vec2 id = vec2(2.0 * floor(point.clock), 2.0 * floor(point.clock + 0.5) - 1.0);
  vec2 raw = fract(vec2(point.clock, point.clock + 0.5));
  vec2 side = vec2(point.lobes.x, 1.0 - point.lobes.y);
  vec2 wave = vec2(seaPhase(raw.x, id.x), seaPhase(raw.y, id.y));
  vec2 size = vec2(seaSize(id.x, side.x, point.around), seaSize(id.y, side.y, point.around));
  vec4 first = seaFront(wave.x, side.x, size.x);
  vec4 second = seaFront(wave.y, side.y, size.y);
  float firstFoam = seaWave(point, first, wave.x, side.x, size.x);
  float secondFoam = seaWave(point, second, wave.y, side.y, size.y);
  if (raw.x > raw.y) firstFoam *= 1.0 - smoothstep(0.0, 0.5, second.x - point.shore) * smoothstep(0.20, 0.32, wave.y);
  else secondFoam *= 1.0 - smoothstep(0.0, 0.5, first.x - point.shore) * smoothstep(0.20, 0.32, wave.x);
  return max(firstFoam, secondFoam);
}

vec3 seaSandFoam(SeaPoint point) {
  float turn = fract(point.clock);
  float other = step(turn, 0.38) + step(0.88, turn);
  float id = 2.0 * floor(point.clock + other * 0.5) - other;
  float wave = seaPhase(fract(turn + other * 0.5), id);
  float side = mix(point.lobes.x, 1.0 - point.lobes.y, other);
  float size = seaSize(id, side, point.around);
  vec4 front = seaFront(wave, side, size);
  float behind = front.x - point.shore;
  float foam = seaWave(point, front, wave, side, size);

  float held = point.clock - 0.05;
  float heldTurn = fract(held);
  float odd = 1.0 - step(0.5, heldTurn);
  float heldId = 2.0 * floor(held) - odd;
  float age = seaPhase(heldTurn + 0.05 + odd * 0.5, heldId);
  float heldSide = mix(point.lobes.x, 1.0 - point.lobes.y, odd);
  float heldSize = seaSize(heldId, heldSide, point.around);
  float stay = seaTop(heldSide, heldSize) - point.shore;
  float left = step(0.60, age);
  float dry = smoothstep(0.73, 0.98, age);
  float wide = (point.grain - 0.38 + (point.lobes.y - 0.5) * 0.3 - dry * 0.42) * mix(0.7, 1.5, heldSize);
  float inside = stay - dry * (0.75 - point.grain) * 0.5;
  float patches = clamp(min(inside, wide - inside) / clamp(point.pixel, 0.004, 0.05) + 0.5, 0.0, 1.0) * step(0.02, wide);
  foam = max(foam, patches * left * (1.0 - step(0.0, behind) * step(wave, 0.60)));

  float shadow = clamp(behind * 6.7 + 1.07, 0.0, 1.0) * step(behind, 0.0) * front.z * (1.0 - smoothstep(0.0, 0.16, front.w));
  float wet = clamp((front.y - point.shore) * 6.7 + 0.3, 0.0, 1.0) * step(0.0, behind) * step(0.001, front.z);
  wet *= clamp((0.98 - wave) * 6.0, 0.0, 1.0);
  wet = max(wet, clamp(stay * 6.7 + 0.3, 0.0, 1.0) * left * clamp((0.98 - age) * 6.0, 0.0, 1.0));
  return vec3(foam, shadow, wet);
}
