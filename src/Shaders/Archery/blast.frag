uniform float uProgress;
uniform float uCooling; // heat lost in the second half, higher ends darker
uniform vec3 uCrust;
uniform vec3 uDeep;
uniform vec3 uBody;
uniform vec3 uHot;
uniform vec3 uCore;

varying vec3 vPoint;
varying vec3 vDirection;
varying vec3 vNormal;
varying vec3 vViewNormal;
varying vec3 vViewDirection;
varying float vAge;
varying float vLumpSeed;

#include ./noise3d.glsl;
#include ../Chunks/paint.glsl;

// Every lump ends by opening in one wide hole on its inner side, in calm colours, so no scraps are left
void main() {
  vec3 grain = vDirection * 2.4 + vLumpSeed * 23.0;
  float billow = sineNoise(grain) * 0.65 + sineNoise(grain * 2.4) * 0.35;
  vec3 fromCore = vPoint - vec3(0.0, 0.12, 0.0);
  float reach = length(fromCore);
  float outside = dot(normalize(vNormal), fromCore / max(reach, 0.001));

  float ending = smoothstep(mix(0.4, 0.6, vLumpSeed), 1.0, vAge);
  float wave = sineNoise(vDirection * 1.2 + vLumpSeed * 31.0);
  float burn = wave * 0.6 + outside * 0.5 + 0.5 - ending * 1.7;
  if (burn < 0.0) discard;

  float facing = clamp(dot(normalize(vViewNormal), normalize(vViewDirection)), 0.0, 1.0);

  float heat = 0.86 - outside * 0.5 + (billow - 0.5) * 0.4 + (0.65 - reach) * 0.5;
  heat += exp(-uProgress * 5.0) * 0.45 - smoothstep(0.4, 1.0, uProgress) * uCooling;
  heat += pow(1.0 - facing, 3.0) * 0.28;
  heat += (1.0 - smoothstep(0.0, 0.14, burn)) * 0.3 * step(0.001, ending);
  heat = min(heat, mix(1.2, 0.46, smoothstep(0.0, 0.15, ending)));

  vec3 color = mix(uCrust, uDeep, smoothstep(0.12, 0.26, heat));
  color = mix(color, uBody, smoothstep(0.3, 0.42, heat));
  color = mix(color, uHot, smoothstep(0.54, 0.68, heat));
  color = mix(color, uCore, smoothstep(0.82, 1.0, heat));
  gl_FragColor = vec4(paintColor(color), 1.0);

  #include <colorspace_fragment>
}
