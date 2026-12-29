uniform vec3 uColor;
uniform vec3 uCoreColor;
uniform float uOpacity;
uniform float uTime;

varying float vAlpha;
varying float vSide;
varying float vDistance; // 0 tail, 1 head
varying float vFlow; // trail widths behind the front, as long as they look from the camera

#include ../Chunks/planeNoise.glsl;
#include ./nose.glsl;

// Height of a flowing stripe across the trail, -1 to 1 times its reach.
float stripe(float along, float reach, float speed, float seed) {
  float swell = 0.35 + 0.65 * planeNoise(vec2(along * 0.23 + seed * 1.7 - uTime * speed * 0.3, seed));
  float spread = reach * swell * smoothstep(0.0, 1.4, vFlow);
  return (planeNoise(vec2(along + seed - uTime * speed, uTime * speed * 0.43 + seed)) - 0.5) * 2.0 * spread;
}

void main() {
  float edge = 1.0 - smoothstep(0.6, 1.0, abs(vSide));
  float behind = vFlow * 4.4;
  float nose = max(trailNose(vFlow), 0.05);
  float mainGap = abs(vSide - stripe(-behind, 0.7, 7.0, 0.0)) / nose;
  float arcGap = abs(vSide - stripe(-behind * 1.65, 1.0, 10.0, 11.0));
  float hairGap = abs(vSide - stripe(-behind * 2.1, 1.05, 12.0, 29.0));
  float bolt = pow(max(0.0, 1.0 - mainGap * 5.5), 1.8);
  float arc = pow(max(0.0, 1.0 - arcGap / max(0.1, fwidth(arcGap) * 1.6)), 2.0) * 0.65;
  float hair = pow(max(0.0, 1.0 - hairGap / max(0.077, fwidth(hairGap) * 1.6)), 2.0) * 0.45;
  float flicker = 0.7 + 0.3 * step(0.35, planeNoise(vec2(uTime * 22.0, vFlow * 1.3)));
  float energy = clamp(bolt + arc + hair, 0.0, 1.0) * flicker;
  float light = pow(max(0.0, 1.0 - mainGap * 2.2), 2.0) * 0.42;
  vec3 color = mix(uColor, uCoreColor, energy);
  float alpha = (energy + light) * edge * vAlpha * uOpacity;
  if (alpha <= 0.004) discard;
  gl_FragColor = vec4(color, alpha);

  #include <colorspace_fragment>
}
