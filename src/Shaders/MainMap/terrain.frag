precision mediump float;

uniform vec3 uWater[4];
uniform vec3 uLand[9];
uniform vec3 uContour;
uniform vec3 uShoreGlow;
uniform vec3 uBeach;
uniform vec3 uRim;
uniform float uWaterTop;
uniform float uLandTop;
uniform sampler2D uRegionIds;
uniform float uWorldHalf;
uniform float uWorldScale;
uniform float uOpen[REGION_COUNT];
uniform float uWoken[REGION_COUNT];
uniform int uRevealRegion;
uniform vec2 uRevealCentre;
uniform float uRevealRadius;
uniform float uRevealInk;
uniform float uRevealGlow;
uniform float uRevealTerrain;

varying float vElevation;
varying vec3 vNormal;
varying vec2 vUv;
varying vec2 vLocal;

const float GRID = 512.0;
const vec3 SUN = vec3(-0.272, 0.906, -0.323);

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float valueNoise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(cell), hash(cell + vec2(1.0, 0.0)), u.x),
    mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

vec3 waterColor(float depth) {
  vec3 color = uWater[0];
  color = mix(color, uWater[1], smoothstep(0.28, 0.40, depth));
  color = mix(color, uWater[2], smoothstep(0.52, 0.64, depth));
  color = mix(color, uWater[3], smoothstep(0.74, 0.84, depth));
  return mix(color, uShoreGlow, smoothstep(0.86, 0.99, depth) * 0.8);
}

vec3 landColor(float height) {
  if (height < 0.10) return uLand[0];
  if (height < 0.22) return uLand[1];
  if (height < 0.35) return uLand[2];
  if (height < 0.48) return uLand[3];
  if (height < 0.60) return uLand[4];
  if (height < 0.72) return uLand[5];
  if (height < 0.84) return uLand[6];
  if (height < 0.95) return uLand[7];
  return uLand[8];
}

float swirlField(vec2 q) {
  vec2 cell = floor(q);
  float best = 1e9;
  vec2 toCentre = vec2(0.0);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 neighbour = cell + vec2(float(i), float(j));
      vec2 centre = neighbour + 0.125 + vec2(hash(neighbour), hash(neighbour + 17.1)) * 0.75;
      vec2 offset = q - centre;
      float distanceSquared = dot(offset, offset);
      if (distanceSquared < best) {
        best = distanceSquared;
        toCentre = offset;
      }
    }
  }
  float d = sqrt(best);
  float spiral = sin(d * 42.0 - atan(toCentre.y, toCentre.x) * 1.5);
  float flow = sin(q.x * 9.0 + q.y * 13.0 + valueNoise(q * 1.7) * 8.0);
  float field = mix(flow, spiral, smoothstep(0.78, 0.32, d));
  return 1.0 - smoothstep(0.25, 0.75, abs(field));
}

float swirl(vec2 p) {
  float line = swirlField(p * 0.014);
  line = max(line, swirlField(p * 0.031 + 31.7) * 0.5);
  return line * (0.7 + 0.3 * valueNoise(p * 0.9));
}

int regionAt(vec2 texel) {
  return clamp(int(texture2D(uRegionIds, (texel + 0.5) / GRID).r * 255.0 + 0.5), 0, REGION_COUNT - 1);
}

float openAt(vec2 texel) {
  return uOpen[regionAt(texel)];
}

float visibility(vec2 world) {
  vec2 grid = (world / (uWorldHalf * 2.0) + 0.5) * (GRID - 1.0);
  vec2 corner = floor(grid);
  vec2 f = grid - corner;
  float open = mix(
    mix(openAt(corner), openAt(corner + vec2(1.0, 0.0)), f.x),
    mix(openAt(corner + vec2(0.0, 1.0)), openAt(corner + vec2(1.0, 1.0)), f.x),
    f.y
  );
  return smoothstep(0.25, 0.75, open);
}

float isoLine(float value, float soft, float hard) {
  float along = fract(value);
  float pixels = min(along, 1.0 - along) / max(fwidth(value), 0.0001);
  return 1.0 - smoothstep(soft, hard, pixels);
}

void main() {
  float elevation = vElevation;
  bool isWater = elevation < uWaterTop;
  float height = clamp((elevation - uWaterTop) / max(uLandTop - uWaterTop, 0.05), 0.0, 1.0);
  float lifted = pow(height, 0.6);
  vec3 color;

  if (isWater) {
    color = waterColor(clamp(elevation / uWaterTop, 0.0, 1.0));
  } else {
    color = landColor(lifted);
    color = mix(color, uBeach, (1.0 - smoothstep(0.0, 0.045, height)) * 0.85);
    color = clamp(color + valueNoise(vUv * 110.0) * 0.04 - 0.02, 0.0, 1.0);
    float light = max(dot(normalize(vNormal), SUN), 0.0);
    color *= clamp(0.55 + 0.45 * light, 0.5, 1.12);
    float contour = clamp(lifted, 0.01, 0.99);
    float minorFade = 1.0 - smoothstep(0.06, 0.22, fwidth(contour * 12.0));
    color = mix(color, uContour, isoLine(contour * 12.0, 0.4, 1.3) * 0.3 * minorFade);
    color = mix(color, uContour, isoLine(contour * 4.0, 0.5, 1.6) * 0.55);
    float coast = 1.0 - smoothstep(0.0, max(fwidth(height) * 2.0, 0.006), height);
    color = mix(color, uContour, coast * 0.7);
  }

  vec2 world = vLocal * uWorldScale;
  int region = regionAt((world / (uWorldHalf * 2.0) + 0.5) * (GRID - 1.0));
  float visible = visibility(world);
  vec3 hidden = waterColor(min(clamp(elevation / uWaterTop, 0.0, 1.0), 0.55));

  if (region == uRevealRegion) {
    float d = distance(world, uRevealCentre);
    float ink = swirl(world);
    vec3 inkDark = mix(vec3(0.015, 0.045, 0.085), uRim * 0.30, ink);
    vec3 inkLit = mix(uRim * 0.14, uRim * 0.95, ink);
    float swept = step(1.0, uRevealRadius);
    float lead = (1.0 - smoothstep(uRevealRadius - 50.0, uRevealRadius + 10.0, d)) * uRevealGlow * swept;
    float lit = lead * mix(0.30, 1.0, smoothstep(uRevealRadius - 340.0, uRevealRadius - 40.0, d));
    vec3 inkColor = mix(inkDark, inkLit, lit);
    if (isWater) {
      color = mix(hidden, color, max(visible, uRevealTerrain));
    } else {
      color = mix(mix(hidden, inkColor, uRevealInk), color, uRevealTerrain);
      color += uRim * ink * lit * uRevealTerrain * 0.3;
      float rim = smoothstep(60.0, 0.0, abs(d - uRevealRadius)) * uRevealGlow * swept;
      color += uRim * rim * 0.3 * (1.0 - uRevealTerrain);
    }
  } else {
    color = mix(color, hidden, 1.0 - visible);
  }

  if (!isWater) {
    float asleep = (1.0 - uWoken[region]) * (region == uRevealRegion ? uRevealTerrain : visible);
    if (asleep > 0.001) {
      float luminance = dot(color, vec3(0.299, 0.587, 0.114));
      vec3 grey = mix(vec3(luminance), color, 0.22) * 0.94 + 0.03;
      grey = mix(grey, vec3(0.86, 0.86, 0.88), swirl(world * 0.7) * 0.22);
      color = mix(color, grey, asleep);
    }
  }

  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
