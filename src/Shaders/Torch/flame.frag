uniform float uFlow; // clock that runs faster as the torch moves
uniform float uGust; // 0 still to 1 full gallop
uniform float uStretch; // flame height over its usual one
uniform float uGlow; // 0 out to 1 burning
uniform vec3 uCore;
uniform vec3 uBody;
uniform vec3 uRim;
varying vec2 vUv;

const int SPARKS = 14;
const int LICKS = 4; // even ones climb the middle, odd ones curl off the shoulders
const vec2 SPREAD = vec2(2.5, 2.0); // card size over the flame's
const float FOOT = 0.12; // share of the card under the flame, room for the halo
// The tone mapping takes the weakest channel out of dark colours, so faint red alone
// would turn a blue night black round the fire. A pale haze leads the halo in instead.
const vec3 HAZE = vec3(0.02, 0.0172, 0.016);
const float HAZE_REACH = 0.06; // halo strength over which the haze builds up
const float WARM_FROM = 0.09; // halo strength that is fully orange

float flameNoise(vec2 point) {
  return shrineNoise(point) * 0.68 + shrineNoise(point * 2.1 + 19.3) * 0.32;
}

float sparkMask(vec2 uv) {
  float mask = 0.0;
  for (int i = 0; i < SPARKS; i++) {
    float seed = float(i);
    float clock = uFlow * (0.4 + 0.35 * shrineHash(vec2(seed, 1.7))) + seed * 0.371;
    float life = fract(clock);
    vec2 roll = vec2(shrineHash(vec2(seed, floor(clock))), shrineHash(vec2(floor(clock), seed + 9.1)));
    vec2 spot = vec2(0.5 + (roll.x - 0.5) * mix(0.2, 0.95, life), 0.3 + life * mix(0.3, 0.68, roll.y));
    spot.x += sin(uFlow * 3.0 + seed * 2.1) * 0.03 * life;
    vec2 gap = uv - spot;
    float size = 0.013 * (0.35 + roll.y * roll.y * 0.9) * (1.0 - life * 0.5);
    float reach = max(abs(gap.x + gap.y * 0.4), abs(gap.y) * 0.75);
    mask = max(mask, (1.0 - smoothstep(size * 0.6, size, reach)) * (1.0 - smoothstep(0.75, 1.0, life)));
  }
  return mask;
}

float lickShape(vec2 point, float seed) {
  float isSide = mod(seed, 2.0);
  float clock = uFlow * mix(0.72, 0.95, isSide) + seed * 0.25;
  float life = fract(clock);
  float roll = shrineHash(vec2(floor(clock), seed + 3.3));
  float reach = mix(0.92, 0.6, isSide) + roll * 0.24;
  float tip = mix(0.36, reach, sqrt(min(life / 0.6, 1.0))) + max(life - 0.6, 0.0) * 0.5;
  float free = smoothstep(0.5, 1.0, life);
  float root = mix(0.26, tip - 0.02, free);
  float along = clamp((point.y - root) / max(tip - root, 0.02), 0.0, 1.0);
  float side = isSide * (seed > 1.5 ? 1.0 : -1.0) * (0.19 + 0.05 * along);
  float middle = side + (1.0 - isSide) * (roll - 0.5) * 0.12;
  float thick = mix(0.17, 0.085, isSide) * mix(1.0, 0.42, free) * smoothstep(0.0, 0.15, life);
  float rooted = pow(1.0 - along, 0.62);
  float loose = sqrt(max(along * (1.0 - along), 0.0)) * 2.0;
  float past = abs(point.y - clamp(point.y, root, tip));
  return thick * mix(rooted, loose, smoothstep(0.1, 0.6, free)) - abs(point.x - middle) * 0.92 - past - 0.004;
}

float blend(float a, float b, float reach) {
  float mixed = clamp(0.5 + 0.5 * (a - b) / reach, 0.0, 1.0);
  return mix(b, a, mixed) + reach * mixed * (1.0 - mixed);
}

void main() {
  float height = (vUv.y - FOOT) * SPREAD.y / (mix(0.4, 1.0, uGlow) * uStretch);
  vec2 point = vec2((vUv.x - 0.5) * 2.0 * SPREAD.x, height);
  vec2 ball = vec2(point.x * 0.86, (height - 0.3) * 1.55);
  float halo = exp(-dot(ball, ball) * 3.6) * 0.42;

  vec2 rim = min(vUv, 1.0 - vUv);
  halo *= smoothstep(0.0, 0.16, rim.x) * smoothstep(0.0, 0.12, rim.y);

  vec2 spot = vec2(point.x * 0.3, height);
  float free = smoothstep(0.28, 1.0, height);
  float sway = shrineNoise(vec2(3.1, height * 2.3 - uFlow * 2.4)) - 0.5;
  float curl = shrineNoise(vec2(spot.x * 3.0 + 8.7, height * 4.6 - uFlow * 4.4)) - 0.5;
  spot.x += (sway * mix(0.62, 0.42, uGust) + curl * 0.3) * free;
  spot.y += (shrineNoise(vec2(spot.x * 5.0 + 1.9, height * 2.6 - uFlow * 3.6)) - 0.5) * 0.26 * free;
  float boil = flameNoise(vec2(spot.x * 5.5 + 4.0, height * 3.4 - uFlow * 3.4)) - 0.5;
  vec2 heart = (spot - vec2(0.0, 0.29)) * vec2(1.0, spot.y > 0.29 ? 0.82 : 1.0);
  float flame = 0.27 - length(heart);
  for (int i = 0; i < LICKS; i++) flame = blend(flame, lickShape(spot, float(i)), 0.07);
  flame += boil * mix(0.03, 0.09, smoothstep(0.2, 0.6, height));
  float hole = shrineNoise(vec2(spot.x * 9.0 + 2.0, height * 6.5 - uFlow * 5.0));
  flame -= smoothstep(0.8, 0.95, hole) * 0.14 * smoothstep(0.42, 0.62, height);

  float edge = mix(0.045, max(fwidth(flame), 0.002) * 2.0, smoothstep(0.15, 0.5, height));
  float body = smoothstep(0.0, edge, flame) * step(-0.02, height);
  float depth = clamp(flame / 0.2, 0.0, 1.0);
  float heat = smoothstep(0.02, 0.62, height) * 0.82 + depth * mix(0.2, 0.42, smoothstep(0.1, 0.5, height)) + boil * 0.22;
  heat *= smoothstep(-0.01, mix(0.1, 0.028, smoothstep(0.3, 0.8, height)), flame);
  vec3 pale = uCore * vec3(1.0, 1.25, 2.6);
  vec3 color = mix(uRim, uBody, smoothstep(0.02, 0.3, heat));
  color = mix(color, uCore, smoothstep(0.3, 0.72, heat));
  color = mix(color, pale, smoothstep(0.62, 1.0, heat));
  float seeThrough = mix(0.68, 0.97, smoothstep(0.15, 0.5, height));
  float cover = body * seeThrough;

  float spark = sparkMask(vUv);
  color = mix(color, pale, spark);
  cover = max(cover, spark);
  float lit = smoothstep(0.0, 0.3, uGlow);
  vec3 glow = uRim * halo * smoothstep(0.0, WARM_FROM, halo) + HAZE * (1.0 - exp(-halo / HAZE_REACH));
  float veil = halo * smoothstep(0.0, 0.3, halo);
  if (max(cover, halo) * lit < 0.002) discard;
  gl_FragColor = vec4(color * cover + glow * (1.0 - cover), 1.0 - (1.0 - cover) * (1.0 - veil)) * lit;
}
