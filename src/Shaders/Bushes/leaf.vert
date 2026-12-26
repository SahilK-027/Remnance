#include <common>
#include <fog_pars_vertex>

attribute float leafIndex;
attribute float leafSpawnT;

#ifdef CROWN_LEAVES
attribute float leafFadeOutT;
uniform float uCrownWind;
uniform vec4 uCrownShake;
uniform vec4 uCrownShakeShape;
uniform vec3 uCrownShadow[CROWN_PALETTES];
uniform vec3 uCrownMid[CROWN_PALETTES];
uniform vec3 uCrownHighlight[CROWN_PALETTES];
varying vec3 vShadowColor;
varying vec3 vMidColor;
varying vec3 vHighlightColor;
#endif

uniform vec3 uLightDirection;
uniform vec4 uLeafLight; // middle, from the sky, from the sun, bottom to top of one leaf card
uniform float uLeafVariety;
uniform sampler2D uVariationMask;
uniform float uTerrainSize;
uniform float uVariationTiling;
uniform float uColorVariation;
uniform vec2 uWindDirection;
uniform float uWindSpeed;
uniform float uWindPhase;
uniform float uWindGust;
uniform float uBreezeScale;
uniform float uSquallScale;
uniform vec3 uPlayerPosition;
uniform vec2 uPlayerVelocity;
uniform float uPlayerRadius;
uniform float uPlayerBendStrength;

varying vec2 vUv;
varying float vLight; // place on the shadow to highlight ramp
varying float vBrightness;
varying vec2 vBurnt; // how burnt, and how dark its brown is

float hash(vec2 point) {
  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 point) {
  vec2 cell = floor(point);
  vec2 local = fract(point);
  local = local * local * (3.0 - 2.0 * local);
  return mix(
    mix(hash(cell), hash(cell + vec2(1.0, 0.0)), local.x),
    mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), local.x),
    local.y
  );
}

vec2 playerPush(vec3 center) {
  vec2 toPlayer = uPlayerPosition.xz - center.xz;
  float distance = length(toPlayer);
  if (distance >= uPlayerRadius) return vec2(0.0);

  float falloff = 1.0 - smoothstep(0.0, uPlayerRadius, distance);
  falloff *= falloff;
  vec2 away = distance > 0.001 ? -toPlayer / distance : vec2(0.0, 1.0);
  float speed = length(uPlayerVelocity);
  vec2 heading = speed > 0.001 ? uPlayerVelocity / speed : vec2(0.0);
  float ahead = clamp(dot(away, heading) * 0.5 + 0.5, 0.2, 1.0);
  float strength = max(speed * 0.8, 0.25);
  return away * falloff * ahead * strength * uPlayerBendStrength;
}

#ifdef CROWN_LEAVES
vec3 crownShake(vec3 center) {
  if (uCrownShake.w <= 0.0) return vec3(0.0);
  float reach = 1.0 - smoothstep(0.0, uCrownShakeShape.x, distance(center.xz, uCrownShake.xy));
  if (reach <= 0.0) return vec3(0.0);
  float seed = hash(center.xz);
  float age = uCrownShake.z;
  float swing = sin(age * uCrownShakeShape.z + seed * 6.2832) * exp(-age * uCrownShakeShape.w);
  float angle = seed * 6.2832;
  return vec3(cos(angle), 0.4 * sin(seed * 17.0), sin(angle)) * swing * reach * uCrownShakeShape.y;
}
#endif

float leafLight(BushLeaf leaf) {
  vec3 facing = normalize(leaf.normal);
  float light = uLeafLight.x
    + uLeafLight.y * facing.y
    + uLeafLight.z * dot(facing, normalize(uLightDirection))
    + uLeafLight.w * position.y;
  return light + uLeafVariety * (leafRandom(leaf.center) * 2.0 - 1.0);
}

void main() {
  BushLeaf leaf = readLeaf(leafIndex);
  float burnt = leafBurnt(leaf.center);
  float size = leaf.size * leafGrowth(leafSpawnT) * leafLeft(leaf.center, burnt);
  #ifdef CROWN_LEAVES
    size *= leafFade(leafFadeOutT);
  #endif

  vec3 cameraRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 cameraUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

  float lift = clamp(position.y + 0.5, 0.0, 1.0);
  float heightMask = pow(lift, 1.5);
  vec2 windPosition = leaf.center.xz + position.xz;
  float breeze = (noise(windPosition * uBreezeScale + uWindPhase * 0.2) - 0.5) * uWindSpeed / 10.0;
  float squall = (noise(windPosition * uSquallScale + uWindPhase * 0.04) - 0.5) * uWindGust;
  float sway = (breeze * 0.7 + squall * 0.3) * heightMask;
  #ifdef CROWN_LEAVES
    sway *= uCrownWind;
  #endif
  vec3 windOffset = vec3(uWindDirection.x, 0.0, uWindDirection.y) * sway * 0.5
    + cameraUp * abs(sway) * 0.1;

  vec2 push = playerPush(leaf.center) * lift * lift * heightMask;
  vec3 worldPosition = leaf.center
    + (cameraRight * position.x + cameraUp * position.y) * size
    + windOffset
    + vec3(push.x, 0.0, push.y);
  #ifdef CROWN_LEAVES
    worldPosition += crownShake(leaf.center);
  #endif

  vec4 mvPosition = viewMatrix * vec4(worldPosition, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  vec2 variationUv = (leaf.center.xz / uTerrainSize + 0.5) * uVariationTiling;
  float variation = smoothstep(0.4, 0.7, texture2D(uVariationMask, variationUv).r);
  vBrightness = 1.0 - uColorVariation + variation * uColorVariation * 2.0;
  vBurnt = vec2(smoothstep(0.05, 0.75, burnt), fract(leafRandom(leaf.center) * 7.0));
  vLight = leafLight(leaf);
  #ifdef CROWN_LEAVES
    int palette = int(leaf.palette);
    vShadowColor = uCrownShadow[palette];
    vMidColor = uCrownMid[palette];
    vHighlightColor = uCrownHighlight[palette];
  #endif
  vUv = uv;

  #include <fog_vertex>
}
