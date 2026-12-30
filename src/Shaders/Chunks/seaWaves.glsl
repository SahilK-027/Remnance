uniform sampler2D uFoamWeb; // distance from a foam strand, 0 on it, 1 mid hole; r wide holes, g small ones
uniform sampler2D uWaveNoise;
uniform float uShoreSeconds;
uniform vec2 uSeaEdge; // from the island centre where river shore ends and sea shore begins

float seaShare(vec2 place) {
  return smoothstep(uSeaEdge.x, uSeaEdge.y, length(place));
}

float seaBlur(vec2 dx, vec2 dy) {
  return 0.5 * log2(max(max(dot(dx, dx), dot(dy, dy)), 1e-9));
}

float seaLod(sampler2D map, float blur, float scale) {
  return blur + log2(scale * float(textureSize(map, 0).x));
}

vec2 seaNoise(vec2 place, float blur, float scale, float drift) {
  return textureLod(uWaveNoise, place * scale + uShoreSeconds * drift, seaLod(uWaveNoise, blur, scale)).rg;
}

vec3 seaFoamColor(vec2 place, float blur, float thick) {
  float hollow = thick < 0.02 ? 0.0 : smoothstep(0.52, 0.66, seaNoise(place, blur, 0.31, 0.01).g);
  return mix(vec3(0.97, 0.985, 1.0), vec3(0.62, 0.74, 0.95), thick * hollow * 0.8);
}

const float WAVE_GAP = 7.4; // between two waves, more or less
const float WAVE_LAND = 6.2; // age when it reaches the sand, the crest breaks 0.8 before
const float WAVE_TOP = 9.8; // age when it is highest up the beach
const float WAVE_DRY = 20.8; // age when its wet sand is dry again, before the wave is forgotten
const float WAVE_LOW = -0.4; // where the front falls back to, below 0 in the water

struct SeaPaint {
  float foam;
  float thick; // foam deep enough to have blue hollows
  float swell; // dark body of the wave
  float face; // lit green water in front of it
  float film; // thin water lying on the sand
  float wet; // sand the last waves have soaked
  float lip; // shade in front of the running foam
};

struct SeaSpot {
  vec2 place;
  float blur; // log2 of what one pixel covers
  float shore; // up the beach, below 0 in the water
  float cliff;
  float pixel;
  vec2 lobes;
  float grain;
  float along;
};

float seaRoom = 14.0; // from the shore to the middle of the water here, so narrow bays get small waves

float seaEdge(float value, float pixel) {
  return clamp(value / max(pixel, 0.035) + 0.5, 0.0, 1.0);
}

float waveSide(float id) {
  return fract(id * 0.618);
}

float waveAge(float clock, float id) {
  return (clock - id) * WAVE_GAP - 1.1 * fract(id * 0.7548 + 0.31);
}

float waveTop(float side) {
  return 1.7 + 3.0 * side;
}

float waveFront(SeaSpot spot, float age, float side, float nextLand) {
  float come = clamp(age / WAVE_LAND, 0.0, 1.0);
  float swim = mix(-clamp(seaRoom - 1.5, 1.0, 13.0), 0.0, come * (0.72 + 0.28 * come));
  float left = 1.0 - clamp((age - WAVE_LAND) / (WAVE_TOP - WAVE_LAND), 0.0, 1.0);
  float run = 1.0 - left * left * left;
  float back = clamp((age - WAVE_TOP) / (nextLand - WAVE_TOP), 0.0, 1.0);
  float lobes = (spot.lobes.r - 0.5) * mix(1.6, 2.6, run) * (1.0 - 0.45 * back);
  float front = mix(swim + waveTop(side) * run, WAVE_LOW, back * back) + lobes;
  return mix(front, min(front, 0.35 * smoothstep(-0.3, 0.3, age - WAVE_LAND)), spot.cliff);
}

float waveWet(SeaSpot spot, float age, float side) {
  if (age < WAVE_LAND - 0.4) return 0.0;
  float reached = waveFront(spot, min(age, WAVE_TOP), side, WAVE_TOP + 1.0);
  float dried = clamp((age - WAVE_TOP) / (WAVE_DRY - WAVE_TOP), 0.0, 1.0);
  float soaked = smoothstep(0.0, mix(0.15, 2.4, sqrt(dried)), reached - spot.shore - dried * 0.8);
  return soaked * (1.0 - smoothstep(0.0, 1.0, dried));
}

void paintWave(inout SeaPaint sea, SeaSpot spot, float front, float age, float nextLand) {
  float shore = spot.shore;
  float pixel = spot.pixel;
  float along = spot.along;
  float behind = front - shore;
  float since = age - WAVE_LAND;
  float rough = spot.grain - 0.5;

  if (behind < -3.0 || behind > 8.0) return;

  float land = smoothstep(-0.2, 0.2, since);
  float back = clamp((age - WAVE_TOP) / (nextLand - WAVE_TOP), 0.0, 1.0);

  float body = smoothstep(0.2, 1.8, age) * (1.0 - smoothstep(-0.5, 0.25, since));
  sea.swell = max(sea.swell, body * smoothstep(-0.7, 0.35, behind) * (1.0 - smoothstep(0.7, 3.4, behind + rough * 1.2)));
  sea.face = max(sea.face, body * smoothstep(1.2, 4.2, age) * smoothstep(-2.8, -0.5, behind) * (1.0 - smoothstep(-0.5, 0.25, behind)));

  sea.film = max(sea.film, seaEdge(behind, pixel) * land);
  sea.lip = max(sea.lip, land * (1.0 - smoothstep(-0.6, 0.6, age - WAVE_TOP)) * smoothstep(-0.34, 0.0, behind) * (1.0 - step(0.0, behind)));
  float roomy = mix(1.0, smoothstep(4.0, 13.0, seaRoom), smoothstep(0.5, 5.0, -shore));
  float old = smoothstep(0.5, 5.0, since);
  float reach = mix(1.0, mix(2.2, 5.6, roomy), smoothstep(-0.8, 1.8, since)) * (1.0 - 0.45 * old);
  float wide = mix(0.26, 3.1, smoothstep(-1.6, -0.1, since + (along - 0.5) * 1.4));
  wide = mix(wide, mix(0.42, 0.75, spot.cliff), smoothstep(0.1, mix(1.7, 2.6, spot.cliff), since));
  wide = mix(wide, mix(0.13, 0.45, spot.cliff), smoothstep(1.7, 4.2, since));
  wide *= mix(0.3, 1.0, roomy);
  if (age < 0.6 || behind < -0.2 || behind > max(reach + 0.5, wide * 1.6)) return;

  vec2 outward = spot.place / max(length(spot.place), 1.0);
  float drift = smoothstep(0.8, 6.0, since) * mix(1.1 * smoothstep(0.0, 2.0, behind), 1.8, spot.cliff);
  vec2 carried = spot.place + outward * (max(front, WAVE_LOW) * exp(-0.1 * max(behind, 0.0)) - drift);
  vec2 webPlace = carried * 0.115 + (spot.lobes - 0.5) * 0.20 + rough * 0.04 + vec2(0.006, -0.004) * uShoreSeconds;
  vec2 web = textureLod(uFoamWeb, webPlace, seaLod(uFoamWeb, spot.blur, 0.115)).rg;

  float crest = smoothstep(1.8, 5.6, age + (along - 0.5) * 4.2);
  float torn = wide * (0.62 + rough * 1.5) + (0.24 - web.x) * wide * 0.9;
  float band = seaEdge(behind, pixel) * seaEdge(torn - behind, pixel) * seaEdge(crest - 0.40 - rough * 0.9 * (1.0 - crest), 0.12);
  band *= 1.0 - smoothstep(0.86, 1.0, back + rough * 0.25);
  band *= 1.0 - spot.cliff * smoothstep(1.2, 3.6, since + rough * 1.5);
  band *= mix(1.0, smoothstep(0.05, 0.35, abs(shore)), smoothstep(0.0, 0.4, back) * (1.0 - spot.cliff));
  sea.thick = max(sea.thick, band * smoothstep(0.5, 1.4, wide));

  float net = 0.30 * smoothstep(-1.1, 0.2, since) * (1.0 - 0.9 * old) * (1.0 - 0.92 * clamp(behind / reach, 0.0, 1.0));
  net += ((along - 0.55) * 0.16 + rough * 0.10) * (1.0 - old) * step(0.01, net);
  float lace = seaEdge(max(net - web.x, net * 0.45 - web.y) * 5.0, clamp(pixel * 1.6, 0.12, 0.8)) * seaEdge(behind, pixel) * step(behind, reach + rough);
  sea.foam = max(sea.foam, max(band, lace * mix(0.95, 0.3, old) * step(0.02, net)));
}

SeaPaint paintSea(vec2 place, vec2 dx, vec2 dy, float shore, float cliff) {
  float blur = seaBlur(dx, dy);
  SeaPaint sea = SeaPaint(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
  float pixel = min(length(dx) + length(dy), 2.0) * 0.6;
  float wide = seaNoise(place, blur, 0.013, 0.0004).r;
  vec2 lobes = seaNoise(place, blur, 0.075, 0.0012);
  float grain = seaNoise(place, blur, 0.5, 0.004).r;
  float along = clamp((lobes.g - 0.5) * 1.5 + 0.5, 0.0, 1.0);
  SeaSpot spot = SeaSpot(place, blur, shore, cliff, pixel, lobes, grain, along);

  float clock = uShoreSeconds / WAVE_GAP + (wide - 0.5) * 0.55;
  float id = floor(clock);
  float age = waveAge(clock, id);
  float oldAge = waveAge(clock, id - 1.0);
  float oldNextLand = oldAge - age + WAVE_LAND;
  float front = waveFront(spot, max(age, 0.0), waveSide(id), WAVE_LAND + WAVE_GAP);
  paintWave(sea, spot, waveFront(spot, oldAge, waveSide(id - 1.0), oldNextLand), oldAge, oldNextLand);
  if (age > 0.0) {
    float swept = smoothstep(-0.1, 0.4, front - shore);
    sea.foam *= 1.0 - swept;
    sea.thick *= 1.0 - swept;
    paintWave(sea, spot, front, age, WAVE_LAND + WAVE_GAP);
  }
  if (shore > -0.3) {
    sea.wet = max(waveWet(spot, age, waveSide(id)), waveWet(spot, oldAge, waveSide(id - 1.0)));
    sea.wet = max(sea.wet, waveWet(spot, waveAge(clock, id - 2.0), waveSide(id - 2.0)));
  }
  return sea;
}
