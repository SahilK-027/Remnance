uniform float uTime;
uniform vec3 uColor;
uniform float uOpacity; // looking straight down, before fresnel
uniform sampler2D uPerlinNoise;
uniform sampler2D uMirrorMap;
uniform mat4 uMirrorMatrix; // world to mirror uv
uniform float uMirrorValid;
uniform vec4 uReflection; // strength, fresnel power, fresnel min, distortion
uniform vec3 uNormal; // scale, speed, strength
uniform vec4 uGlint; // xyz direction toward the hall light, w strength
uniform vec4 uGlintShape; // sharp power, sharp strength, soft power, soft strength
uniform sampler2D uRefractionMap; // the hall drawn without the pool
uniform float uRefraction; // screen uv the ripples bend the floor by
uniform vec2 uAbsorb; // basin depth m, absorption per m of view path
uniform float uRingRate; // ring clock per second
#include "../Chunks/shoreRings.glsl"
varying vec3 vWorld;
varying vec3 vRest;
varying vec3 vView;
varying vec4 vClip;

void main() {
  vec3 waveUp = waveNormal(vRest.xz);
  vec2 slope = -waveUp.xz / waveUp.y;
  vec2 normalUv = vWorld.xz * uNormal.x;
  float normalTime = uTime * uNormal.y;
  vec2 normalA = texture2D(uPerlinNoise, mat2(0.939, -0.343, 0.343, 0.939) * normalUv + normalTime * vec2(1.0, 0.62)).rg;
  vec2 normalB = texture2D(uPerlinNoise, mat2(0.796, 0.605, -0.605, 0.796) * normalUv * 2.3 - normalTime * vec2(0.71, 1.0)).rg;
  slope += (normalA + normalB - 1.0) * uNormal.z;

  vec3 viewDirection = normalize(vView);
  vec3 surfaceNormal = normalize(vec3(-slope.x, 1.0, -slope.y));
  float fresnel = pow(1.0 - clamp(dot(viewDirection, surfaceNormal), 0.0, 1.0), uReflection.y);
  fresnel = mix(uReflection.z, 1.0, fresnel) * uReflection.x;

  vec2 screenUv = vClip.xy / vClip.w * 0.5 + 0.5;
  vec3 below = texture2D(uRefractionMap, clamp(screenUv + slope * uRefraction, 0.002, 0.998)).rgb;
  if (!(dot(below, vec3(1.0)) >= 0.0 && dot(below, vec3(1.0)) < 6e4)) below = uColor;
  float path = uAbsorb.x / max(viewDirection.y, 0.05);
  float murk = 1.0 - exp(-path * uAbsorb.y);
  vec3 color = mix(below * mix(vec3(1.0), uColor * 3.0, 0.35), uColor, max(murk, uOpacity));
  if (uMirrorValid > 0.5) {
    vec4 coord = uMirrorMatrix * vec4(vWorld, 1.0);
    vec2 mirrorUv = coord.xy / max(coord.w, 1e-4) + slope * uReflection.w * vec2(1.0, 1.8);
    vec3 reflection = texture2D(uMirrorMap, clamp(mirrorUv, 0.002, 0.998)).rgb;
    if (!(dot(reflection, vec3(1.0)) >= 0.0 && dot(reflection, vec3(1.0)) < 6e4)) reflection = uColor;
    color = mix(color, reflection, fresnel);
  }
  float facing = max(dot(reflect(-viewDirection, surfaceNormal), normalize(uGlint.xyz)), 0.0);
  float glint = pow(facing, uGlintShape.x) * uGlintShape.y + pow(facing, uGlintShape.z) * uGlintShape.w;
  color += vec3(glint * uGlint.w);

  color = mix(color, uRingColor, shoreRings(uPerlinNoise, vRest.xz, uTime * uRingRate) * 0.85);

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
