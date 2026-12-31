#include <common>
#include <fog_pars_fragment>

uniform float uFogFloor; // fog transmittance floor, keeps a faint waypoint

#include ../Chunks/glowFloor.glsl;

vec4 fadeGlow(vec4 glow) {
#ifdef USE_FOG
  vec4 fogA;
  vec4 fogB;
  fogTerms(vFogWorldPosition, fogA, fogB);
  float transmittance = (1.0 - fogA.a) * (1.0 - fogB.a);
  float luminance = dot(glow.rgb, vec3(0.2126, 0.7152, 0.0722));
  vec3 envHue = fogColor / max(max(fogColor.r, fogColor.g), max(fogColor.b, 1e-3));
  glow.rgb = mix(glow.rgb, luminance * envHue, (1.0 - transmittance) * 0.55);
  glow *= max(transmittance, uFogFloor);
#endif
  return glow;
}

vec4 glowFog(vec4 glow) {
  vec4 faded = fadeGlow(glow);
  return vec4(liftGlow(faded.rgb), faded.a);
}