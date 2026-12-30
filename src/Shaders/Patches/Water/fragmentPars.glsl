#include "../../Chunks/bSpline.glsl"
#include "../../Chunks/seaWaves.glsl"

uniform sampler2D uHeightMap; // world height per terrain vertex
uniform float uHeightSize; // texels per side
uniform vec2 uHeightUv;
uniform sampler2D uPerlinNoise;
uniform float uWaterLevel;
uniform float uSeaFloor;

uniform vec3 uWaterColor;
uniform float uWaterOpacity;
uniform vec3 uWaterColorDeep;
uniform float uWaterOpacityDeep;
uniform float uColorDepthMax;

uniform float uWaterTime;
#ifdef SEA
uniform sampler2D uSeaMap; // r distance to the shore, below 0 on land, g share of cliff on it, b room for waves
#endif

uniform float uRipplesRatio;
uniform float uNoiseScale1;
uniform float uNoiseScale2;
uniform float uNoiseSpeed1;
uniform float uNoiseSpeed2;
uniform float uNoiseMix1;
uniform float uNoiseMix2;
uniform float uNoiseDepthInfluence;
uniform float uRippleFrequency;
uniform float uRippleInnerEdge;
uniform float uRippleOuterEdge;
uniform float uBreakupMin;
uniform float uBreakupMax;
uniform float uWaterDepthFade;
uniform float uRippleOpacity;
uniform float uShoreMaskThreshold; // normalised depth
uniform float uDiscardThreshold;

uniform sampler2D uContactField; // age, 0 on an object's waterline, 1 in open water
uniform vec4 uContactRegion; // xy = field origin (world xz), z = side (m), w = 1 when valid
uniform vec2 uContactShore; // x = age under which rings part, y = ring lag (normalised depth)

uniform float uSplashesRatio;
uniform float uSplashesNoiseFrequency;
uniform float uSplashesTimeFrequency;
uniform float uSplashesEdgeAttenuationLow;
uniform float uSplashesEdgeAttenuationHigh;
uniform float uSplashesThickness;

uniform float uIceRatio;
uniform vec3 uIceColor;
uniform vec4 uIceShape; // x = floe cell (m), y = shelf depth (m), z = floe reach depth (m), w = density
uniform vec3 uIceRimColor;
uniform vec2 uIceShade; // x = rim width (cell edge units), y = snow mottling

uniform float uSurfaceRatio;
uniform float uSurfaceScale;
uniform float uSurfaceSpeed;
uniform float uSurfaceThreshold;
uniform float uSurfaceWidth; // band half width in noise units
uniform float uSurfaceOpacity;
uniform vec3 uSurfaceColor;

uniform vec3 uNormalParams; // x = scale, y = speed, z = slope strength
uniform sampler2D uReflectionMap; // linear, lit and fogged
uniform float uReflectionValid; // 1 = map is current, 0 = sky gradient only
uniform vec2 uReflectionSize; // texels
uniform vec4 uReflectionParams; // x = strength, y = fresnel power, z = fresnel floor, w = distortion
uniform float uReflectionShoreFade;
uniform vec3 uReflectionSkyColor;
uniform vec3 uReflectionHorizonColor;
uniform vec3 uGlitterDirection; // surface to the sun or moon
uniform vec3 uGlitterColor;
uniform vec4 uGlitterParams; // x = intensity, y = dash softness, z = path narrowness towards the eye, w = across it

varying vec2 vHeightUv;
varying vec3 vWorldPosition;
varying float vDetailFade;
varying vec4 vReflectionCoord;

vec2 gWaterSlope = vec2(0.0);
float gWaterMirror = 0.0;
float seaFlag = 0.0; // share of the painted sea in this pixel
float seaCalm = 1.0; // how much of the mirror it keeps
vec2 gGlitterUv = vec2(0.0);
vec2 gGlitterDx = vec2(0.0);
vec2 gGlitterDy = vec2(0.0);

const float GLITTER_TAPER = 450.0;
const mat2 GLITTER_WIDE = mat2(0.310, -0.110, 0.090, 1.450); // two leaning grids whose repeats never meet
const mat2 GLITTER_FINE = mat2(0.690, 0.480, -0.340, 2.900);

float contactAge(vec2 place) {
  if (uContactRegion.w < 0.5) return 1.0;
  vec2 uv = (place - uContactRegion.xy) / uContactRegion.z;
  uv.y = 1.0 - uv.y;
  if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return 1.0;
  return texture2D(uContactField, uv).r;
}

float sampleHeightSmooth(vec2 uv) {
  vec4 offset;
  vec2 weight;
  bSplineTaps(uv, vec2(uHeightSize), offset, weight);
  return mix(
    mix(texture2D(uHeightMap, offset.yw).r, texture2D(uHeightMap, offset.xw).r, weight.x),
    mix(texture2D(uHeightMap, offset.yz).r, texture2D(uHeightMap, offset.xz).r, weight.x),
    weight.y);
}

vec3 sampleReflectionSmooth(vec2 uv) {
  vec4 offset;
  vec2 weight;
  bSplineTaps(uv, uReflectionSize, offset, weight);
  return mix(
    mix(texture2D(uReflectionMap, offset.yw).rgb, texture2D(uReflectionMap, offset.xw).rgb, weight.x),
    mix(texture2D(uReflectionMap, offset.yz).rgb, texture2D(uReflectionMap, offset.xz).rgb, weight.x),
    weight.y);
}

float waterHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

vec2 waterHash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453123);
}

// x = distance to the nearest point, y = gap to the second, z = cell random.
vec3 voronoiRain(vec2 uv, float repeat) {
  uv *= repeat;
  vec2 cell = floor(uv);
  vec2 local = fract(uv);
  float nearest = 1.0;
  float second = 1.0;
  vec2 bestId = vec2(0.0);
  for (int y = 0; y <= 1; y++) {
    for (int x = 0; x <= 1; x++) {
      vec2 neighbor = vec2(float(x), float(y));
      vec2 point = waterHash2(mod(cell + neighbor, repeat));
      float gap = length(neighbor + point - local);
      if (gap < nearest) {
        second = nearest;
        nearest = gap;
        bestId = cell + neighbor;
      } else if (gap < second) {
        second = gap;
      }
    }
  }
  return vec3(nearest, second - nearest, waterHash2(fract(bestId / repeat)).x);
}

// xy = pixel to nearest point, z = F2 - F1 (0 on a border), w = cell random.
vec4 voronoiIce(vec2 p) {
  vec2 cell = floor(p);
  vec2 local = fract(p);
  float nearest = 8.0;
  float second = 8.0;
  vec2 best = vec2(0.0);
  vec2 bestId = vec2(0.0);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 neighbor = vec2(float(x), float(y));
      vec2 diff = neighbor + waterHash2(cell + neighbor) - local;
      float gap = dot(diff, diff);
      if (gap < nearest) {
        second = nearest;
        nearest = gap;
        best = diff;
        bestId = cell + neighbor;
      } else if (gap < second) {
        second = gap;
      }
    }
  }
  return vec4(best, sqrt(second) - sqrt(nearest), waterHash(bestId + 17.3));
}
