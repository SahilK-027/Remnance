uniform vec3 uColor;
uniform float uOpacity;
uniform float uTime;

varying float vAlpha;
varying float vSide;
varying float vDistance; // 0 tail, 1 head
varying float vFlow; // trail widths behind the front, as long as they look from the camera

#include ../Chunks/planeNoise.glsl;
#include ./nose.glsl;

void main() {
  float across = abs(vSide) / max(trailNose(vFlow), 0.001);
  float body = 1.0 - smoothstep(0.1, 1.0, across);
  float line = 1.0 - smoothstep(0.0, 0.3, across);
  float streak = 0.7 + 0.3 * planeNoise(vec2(-vFlow * 0.08 - uTime * 5.0, vSide * 2.5));
  float alpha = (body * body * body * 0.5 * streak + line * 0.4) * vAlpha * uOpacity;
  if (alpha <= 0.004) discard;
  gl_FragColor = vec4(uColor, alpha);

  #include <colorspace_fragment>
}
