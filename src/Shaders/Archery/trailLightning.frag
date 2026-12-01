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
  float amplitude = 0.25 + 0.65 * (1.0 - vDistance);
  float wobble = (trailNoise(vec2(vDistance * 14.0 - uTime * 7.0, uTime * 3.0)) - 0.5) * 2.0 * amplitude;
  float bolt = pow(max(0.0, 1.0 - abs(vSide - wobble) * 3.5), 1.6);
  float branchWobble = (trailNoise(vec2(vDistance * 23.0 + 11.0 - uTime * 10.0, uTime * 4.5)) - 0.5) * 2.0 * amplitude * 1.3;
  float branch = pow(max(0.0, 1.0 - abs(vSide - branchWobble) * 6.0), 2.0) * 0.55;
  float flicker = 0.55 + 0.45 * step(0.35, trailNoise(vec2(uTime * 22.0, vDistance * 5.0)));
  float haze = (1.0 - smoothstep(0.1, 1.0, across)) * 0.3;
  float energy = clamp(bolt + branch, 0.0, 1.3);
  vec3 color = mix(uColor, uCoreColor, clamp(energy, 0.0, 1.0));
  float alpha = (haze + energy * flicker) * vAlpha * uOpacity;
  if (alpha <= 0.004) discard;
  gl_FragColor = vec4(color, alpha);
}
