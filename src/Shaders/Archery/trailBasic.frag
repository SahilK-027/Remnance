uniform vec3 uColor;
uniform float uOpacity;
uniform float uTime;

varying float vAlpha;
varying float vSide;
varying float vDistance; // 0 tail, 1 head

#include ./noise.glsl;

void main() {
  float across = abs(vSide);
  float edge = 1.0 - smoothstep(0.35, 1.0, across);
  float streak = 0.7 + 0.3 * trailNoise(vec2(vDistance * 6.0 - uTime * 5.0, vSide * 2.5));
  float alpha = edge * edge * streak * vAlpha * uOpacity;
  if (alpha <= 0.004) discard;
  gl_FragColor = vec4(uColor, alpha);
}
