uniform sampler2D uTrail; // r opacity, fades with age; g shape, only ever grows
uniform vec2 uRegionOrigin; // world xz of the trail region's min corner
uniform float uRegionSize; // m
uniform float uOpacity;
uniform float uFoamScale; // cells per m
uniform vec3 uFoamColor;
uniform float uTime;

varying vec2 vWakeWorld;

float wakeHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

vec2 wakeHash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453123);
}

float wakeNoise(vec2 p) {
  vec2 cell = floor(p);
  vec2 local = fract(p);
  vec2 eased = local * local * (3.0 - 2.0 * local);
  return mix(mix(wakeHash(cell), wakeHash(cell + vec2(1.0, 0.0)), eased.x),
             mix(wakeHash(cell + vec2(0.0, 1.0)), wakeHash(cell + vec2(1.0, 1.0)), eased.x),
             eased.y);
}

vec2 wakeVoronoi(vec2 p) {
  vec2 cell = floor(p);
  vec2 local = fract(p);
  float nearest = 8.0;
  float second = 8.0;
  vec2 nearestCell = vec2(0.0);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 neighbour = vec2(float(x), float(y));
      float distance = length(neighbour + wakeHash2(cell + neighbour) - local);
      if (distance < nearest) {
        second = nearest;
        nearest = distance;
        nearestCell = cell + neighbour;
      } else if (distance < second) {
        second = distance;
      }
    }
  }
  return vec2(second - nearest, wakeHash(nearestCell));
}

vec4 boatWakeColor() {
  vec2 trailUv = (vWakeWorld - uRegionOrigin) / uRegionSize;
  vec2 trail = texture2D(uTrail, trailUv).rg;
  float intensity = trail.r;
  float shape = trail.g;
  if (shape < 0.02) discard;

  float age = clamp(intensity * 3.6, 0.0, 1.0);

  vec2 p = vWakeWorld * uFoamScale;
  p += 0.45 * (vec2(wakeNoise(p * 0.9 + uTime * 0.22),
                    wakeNoise(p * 0.9 + 19.7 - uTime * 0.19)) - 0.5);
  p += 0.22 * (vec2(wakeNoise(p * 2.3 + 7.3 + uTime * 0.45),
                    wakeNoise(p * 2.3 + 31.1 - uTime * 0.4)) - 0.5);
  vec2 cells = wakeVoronoi(p);

  float web = 1.0 - smoothstep(0.05, 0.16, cells.x);
  float wedgeShape = shape + 0.35 * (wakeNoise(vWakeWorld * 0.7 + uTime * 0.12) - 0.5);
  web *= smoothstep(0.55, 0.85, wedgeShape);

  float rimShape = wedgeShape + 0.18 * (wakeNoise(vWakeWorld * 1.6 + 53.7 + uTime * 0.1) - 0.5);
  float rim = smoothstep(0.38, 0.52, rimShape) * (1.0 - smoothstep(0.58, 0.72, rimShape));
  web = max(web, rim);

  float line = smoothstep(0.04, 0.07, shape) * (1.0 - smoothstep(0.09, 0.12, shape));
  float dash = smoothstep(0.30, 0.50, wakeNoise(vWakeWorld * 0.9));
  float streak = line * dash;

  float streakAge = clamp(intensity * 14.0, 0.0, 1.0);
  float alpha = max(web * age, streak * streakAge) * uOpacity;
  if (alpha < 0.015) discard;

  return vec4(uFoamColor, alpha);
}
