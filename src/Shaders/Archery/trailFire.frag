uniform vec3 uColor;
uniform vec3 uCoreColor;
uniform float uOpacity;
uniform float uTime;

varying float vAlpha;
varying float vSide;
varying float vDistance; // 0 tail, 1 head

#include ./noise.glsl;

const vec3 COOLED_RED = vec3(0.55, 0.05, 0.0);

void main() {
  float across = abs(vSide);
  float flame = (trailNoise(vec2(vDistance * 7.0 + uTime * 3.5, vSide * 2.2))
    + 0.5 * trailNoise(vec2(vDistance * 16.0 + uTime * 6.0, vSide * 4.5 + 3.0))) / 1.5;
  float haze = 1.0 - smoothstep(0.08, 1.0, across);
  float erosion = mix(0.95, 0.25, vDistance);
  haze *= smoothstep(erosion - 0.3, erosion + 0.3, flame + haze * 0.45);
  float core = pow(1.0 - smoothstep(0.0, 0.3, across), 1.4);
  float heat = clamp(vDistance * 0.85 + core * 0.5, 0.0, 1.0);
  vec3 color = mix(COOLED_RED, mix(uColor, uCoreColor, core), smoothstep(0.1, 0.75, heat));
  float alpha = (haze * 0.75 + core * (0.5 + 0.7 * heat)) * vAlpha * uOpacity;
  if (alpha <= 0.004) discard;
  gl_FragColor = vec4(color, alpha);
}
