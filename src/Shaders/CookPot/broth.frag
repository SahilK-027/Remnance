uniform float uFlow; // eased clock, runs faster with heat
uniform float uHeat; // 0 idle to 1 full boil
uniform float uRadius;
uniform vec4 uBursts[5]; // x, z, s since landing (negative when idle), seed
uniform vec4 uFoods[5]; // x, z, reach, strength
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uOil;
uniform vec3 uHerb;
uniform vec3 uGleam;
varying vec2 vPoint;

const int BUBBLES = 22;

vec2 ring(vec2 offset, float reach, float width) {
  float far = max(length(offset), 0.001);
  float across = (far - reach) / width;
  return -across * exp(-across * across) * offset / far;
}

void main() {
  float radius = length(vPoint) / uRadius;
  if (radius > 1.0) discard;
  float churn = 0.25 + uHeat * 0.75;
  vec2 warp = vec2(
    shrineNoise(vPoint * 2.1 + vec2(uFlow * 0.31, -uFlow * 0.17)),
    shrineNoise(vPoint * 2.1 + vec2(-uFlow * 0.23, uFlow * 0.27) + 13.0)
  ) - 0.5;
  vec2 point = vPoint + warp * 0.34;
  vec2 slope = warp * (0.35 + uHeat * 0.45);
  float dome = 0.0;
  float rim = 0.0;
  for (int i = 0; i < BUBBLES; i++) {
    float index = float(i);
    float order = index / float(BUBBLES);
    float share = smoothstep(order - 0.12, order + 0.12, 0.16 + uHeat * 0.95);
    if (share <= 0.0) continue;
    float rate = 0.55 + shrineHash(vec2(index, 3.0)) * 0.6;
    float clock = uFlow * rate + shrineHash(vec2(index, 5.0)) * 7.0;
    float turn = floor(clock);
    float life = fract(clock);
    float angle = shrineHash(vec2(index, turn)) * 6.2832;
    float away = sqrt(shrineHash(vec2(index + 40.0, turn))) * uRadius * 0.86;
    vec2 offset = vPoint - vec2(cos(angle), sin(angle)) * away;
    float full = mix(0.05, 0.14, shrineHash(vec2(index, 8.0))) * share;
    if (length(offset) > full * 2.9 + 0.07) continue;
    float size = full * smoothstep(0.0, 0.62, life);
    float alive = 1.0 - smoothstep(0.66, 0.72, life);
    float reach = length(offset) / max(size, 0.001);
    float cover = (1.0 - smoothstep(0.86, 1.0, reach)) * alive * smoothstep(0.0, 0.02, size);
    dome = max(dome, cover);
    rim = max(rim, smoothstep(0.55, 0.95, reach) * cover);
    slope += offset / max(size, 0.001) * cover * 1.15;
    float pop = clamp((life - 0.68) / 0.32, 0.0, 1.0);
    slope += ring(offset, full * (1.0 + pop * 1.9), 0.022) * (1.0 - pop) * step(0.001, pop) * share * 0.9;
  }
  float contact = 0.0;
  for (int i = 0; i < 5; i++) {
    vec4 burst = uBursts[i];
    if (burst.z >= 0.0) {
      vec2 offset = vPoint - burst.xy;
      float fade = max(0.0, 1.0 - burst.z / 1.3);
      slope += ring(offset, burst.z * 0.75, 0.05) * fade * fade * 2.2;
      slope += ring(offset, burst.z * 0.75 - 0.14, 0.04) * fade * fade * 1.4;
    }
    vec4 food = uFoods[i];
    if (food.w > 0.0) {
      vec2 offset = vPoint - food.xy;
      float far = length(offset);
      contact = max(contact, (1.0 - smoothstep(food.z * 0.7, food.z * 1.35, far)) * food.w);
      float beat = fract(uFlow * 0.4 + float(i) * 0.31);
      slope += ring(offset, food.z * (0.95 + beat * 0.8), 0.03) * (1.0 - beat) * smoothstep(0.0, 0.2, beat) * food.w * 0.6;
    }
  }
  vec3 normal = normalize(vec3(slope, 0.8));
  float lit = dot(normal, normalize(vec3(-0.42, -0.5, 0.76)));
  float body = shrineFbm(point * 2.6 + 4.0);
  vec3 color = mix(uDeep, uShallow, clamp(body * 0.9 + radius * radius * 0.35, 0.0, 1.0));
  float froth = shrineFbm(point * 5.5 + vec2(uFlow * 0.12, 9.0));
  froth = smoothstep(0.42, 0.95, froth + radius * radius * 0.2 * churn);
  color = mix(color, uShallow * vec3(1.15, 1.25, 1.45), froth * 0.45 * churn);
  float oil = smoothstep(0.5, 0.95, shrineNoise(point * 6.0 + 27.0));
  color = mix(color, uOil, oil * 0.4 * (1.0 - dome));
  vec2 flake = point * 15.0;
  vec2 cell = floor(flake);
  vec2 inside = fract(flake) - 0.5 - (vec2(shrineHash(cell + 3.0), shrineHash(cell + 7.0)) - 0.5) * 0.5;
  float tilt = shrineHash(cell + 11.0) * 6.2832;
  inside = vec2(inside.x * cos(tilt) + inside.y * sin(tilt), inside.y * cos(tilt) - inside.x * sin(tilt));
  float herb = (1.0 - smoothstep(0.1, 0.17, length(inside * vec2(0.65, 1.5)))) * step(0.84, shrineHash(cell + 19.0));
  color = mix(color, uHerb, herb * 0.85 * (1.0 - dome));
  color *= 0.66 + 0.46 * smoothstep(0.1, 0.95, lit);
  color = mix(color, uShallow * 1.2, dome * 0.4 + rim * 0.35);
  color *= 1.0 - contact * 0.3;
  color *= 1.0 - smoothstep(0.86, 1.0, radius) * 0.28;
  color = mix(color, uGleam, smoothstep(0.955, 0.995, lit) * mix(0.22, 0.75, dome));
  gl_FragColor = vec4(color, 0.96);
  #include <colorspace_fragment>
}
