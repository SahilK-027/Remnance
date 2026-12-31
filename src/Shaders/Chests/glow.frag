uniform vec3 uColor;
uniform float uIntensity;
uniform float uTime;
uniform float uBrightness;

varying vec2 vUv;
varying float vSeed;
varying float vCore;

#include ../Chunks/glowFloor.glsl;

void main() {
  float flicker = 0.65 + 0.35 * sin(uTime * (1.4 + vSeed * 2.3) + vSeed * 17.0);
  float across = abs(vUv.x * 2.0 - 1.0);
  float edge = exp(-across * across * 6.0);
  float base = smoothstep(0.0, 0.18, vUv.y);
  float tip = pow(1.0 - vUv.y, 2.2);
  float shaft = edge * base * tip * flicker * uBrightness;
  float core = pow(1.0 - clamp(length(vUv * 2.0 - 1.0), 0.0, 1.0), 3.0) * 0.6;
  float alpha = mix(shaft, core, vCore) * uIntensity;
  gl_FragColor = liftGlow(vec4(uColor, alpha));
}
