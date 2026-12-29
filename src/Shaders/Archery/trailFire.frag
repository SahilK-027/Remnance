uniform vec3 uColor;
uniform vec3 uCoreColor;
uniform float uOpacity;
uniform float uTime;

varying float vAlpha;
varying float vSide;
varying float vDistance; // 0 tail, 1 head
varying float vBehind; // trail widths behind the front
varying float vFlow; // the same, but as long as it looks from the camera

#include ../Chunks/planeNoise.glsl;
#include ./nose.glsl;

const vec3 COOLED_RED = vec3(0.62, 0.07, 0.01);

void main() {
  float along = -vFlow;
  float front = min(vDistance, 1.0 - 0.7 * smoothstep(0.0, 3.4, vBehind));
  float across = abs(vSide) / max(trailNose(vFlow), 0.001);
  float sway = (planeNoise(vec2(along * 1.1 + uTime * 2.2, 5.0)) - 0.5) * (1.0 - front) * 0.7;
  float side = vSide + sway;
  float flame = (planeNoise(vec2(along * 2.0 + uTime * 3.5, side * 2.6))
    + 0.8 * planeNoise(vec2(along * 4.6 + uTime * 6.0, side * 6.0 + 3.0))) / 1.8;
  float swell = 0.55 + 0.45 * smoothstep(0.2, 0.8, planeNoise(vec2(along * 0.8 + uTime * 3.5, sign(vSide) * 4.0)));
  float haze = 1.0 - smoothstep(0.05, 1.0, across / mix(swell, 1.0, front * front));
  float erosion = mix(1.0, 0.25, front);
  haze *= smoothstep(erosion - 0.2, erosion + 0.26, flame + haze * 0.5);
  float core = pow(1.0 - smoothstep(0.0, 0.42, abs(side)), 1.4) * mix(0.35, 1.0, front) * haze;
  float heat = clamp(front * 0.75 + core * 0.5, 0.0, 1.0);
  vec3 color = mix(COOLED_RED, mix(uColor, uCoreColor, core), smoothstep(0.1, 0.75, heat));
  float alpha = (haze * 0.75 + core * 0.45) * vAlpha * uOpacity;
  if (alpha <= 0.004) discard;
  gl_FragColor = vec4(color, alpha);

  #include <colorspace_fragment>
}
