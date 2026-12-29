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

void main() {
  float along = -vFlow;
  float front = min(vDistance, 1.0 - 0.6 * smoothstep(0.0, 3.8, vBehind));
  float across = abs(vSide) / max(trailNose(vFlow), 0.001);
  float goo = (planeNoise(vec2(along * 1.2 + uTime * 1.6, vSide * 1.9))
    + 0.5 * planeNoise(vec2(along * 2.7 + uTime * 2.6, vSide * 3.4 + 5.0))) / 1.5;
  float swell = 0.5 + 0.5 * smoothstep(0.2, 0.8, planeNoise(vec2(along * 0.9 + uTime * 1.6, sign(vSide) * 4.0)));
  float haze = 1.0 - smoothstep(0.05, 1.0, across / swell);
  float erosion = mix(0.95, 0.3, front);
  haze *= smoothstep(erosion - 0.35, erosion + 0.35, goo + haze * 0.5);
  float wobble = (planeNoise(vec2(along * 1.4 - uTime * 1.8, uTime * 0.7)) - 0.5) * 0.7 * smoothstep(0.0, 1.5, vFlow);
  float core = pow(max(0.0, 1.0 - abs(vSide - wobble) * 3.4), 1.6) * smoothstep(0.0, 0.35, vFlow);
  vec2 space = vec2(along * 3.0 + uTime * 2.2, vSide * 2.8);
  vec2 cell = floor(space);
  vec2 local = fract(space) - 0.5 + (vec2(planeHash(cell), planeHash(cell + 7.0)) - 0.5) * 0.5;
  float drop = smoothstep(0.2, 0.06, length(local)) * step(0.5, planeHash(cell + 3.0));
  drop *= smoothstep(0.05, 0.35, vDistance) * (1.0 - smoothstep(0.6, 1.0, across));
  vec3 color = mix(uColor, uCoreColor, clamp(core * 0.8 + drop * 0.5, 0.0, 1.0));
  float alpha = (haze * 0.7 + core * 0.6 + drop * 0.55) * vAlpha * uOpacity;
  if (alpha <= 0.004) discard;
  gl_FragColor = vec4(color, alpha);

  #include <colorspace_fragment>
}
