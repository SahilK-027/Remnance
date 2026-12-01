uniform vec3 uColor;
uniform vec3 uCoreColor;
uniform float uOpacity;
uniform float uTime;

varying float vAlpha;
varying float vSide;
varying float vDistance; // 0 tail, 1 head

#include ./noise.glsl;

void main() {
  float across = abs(vSide);
  float goo = (trailNoise(vec2(vDistance * 4.0 + uTime * 1.6, vSide * 1.8))
    + 0.5 * trailNoise(vec2(vDistance * 9.0 + uTime * 2.6, vSide * 3.2 + 5.0))) / 1.5;
  float haze = 1.0 - smoothstep(0.1, 1.0, across);
  float erosion = mix(0.85, 0.3, vDistance);
  haze *= smoothstep(erosion - 0.35, erosion + 0.35, goo + haze * 0.5);
  float wobble = (trailNoise(vec2(vDistance * 5.0 - uTime * 1.8, uTime * 0.7)) - 0.5) * 0.7 * (1.0 - vDistance * 0.5);
  float core = pow(max(0.0, 1.0 - abs(vSide - wobble) * 3.0), 1.6);
  vec2 bubbleSpace = vec2(vDistance * 10.0 + uTime * 2.2, vSide * 3.0);
  vec2 cell = floor(bubbleSpace);
  vec2 offset = fract(bubbleSpace) - 0.5;
  offset.x += (trailHash(cell) - 0.5) * 0.5;
  offset.y += (trailHash(cell + 7.0) - 0.5) * 0.5;
  float bubble = smoothstep(0.22, 0.1, length(offset)) * step(0.45, trailHash(cell + 3.0));
  bubble *= smoothstep(0.0, 0.35, vDistance) * haze;
  vec3 color = mix(uColor, uCoreColor, clamp(core + bubble * 0.8, 0.0, 1.0));
  float alpha = (haze * 0.7 + core * 0.85 + bubble * 0.6) * vAlpha * uOpacity;
  if (alpha <= 0.004) discard;
  gl_FragColor = vec4(color, alpha);
}
