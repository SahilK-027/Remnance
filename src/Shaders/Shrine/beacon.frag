uniform vec3 uColor;
uniform float uOpacity;
uniform float uTime;
uniform float uIntensity;
uniform float uDay; // 1 full day, 0 night
uniform float uStreakSpeed;
uniform float uTopWidth;
uniform float uTaperCurve;

varying vec2 vUv;
varying float vRise;

float beaconHash(float n) {
  return fract(sin(n) * 43758.5453);
}

float beaconNoise(float x) {
  float cell = floor(x);
  float blend = fract(x);
  return mix(beaconHash(cell), beaconHash(cell + 1.0), blend * blend * (3.0 - 2.0 * blend));
}

void main() {
  float across = abs(vUv.x - 0.5) * 2.0;
  float up = vUv.y;
  float waver = (beaconNoise(up * 6.0 - uTime * 0.6) - 0.5) * 0.1 * up;
  across = abs(across + waver);
  across /= uTopWidth + (1.0 - uTopWidth) * pow(1.0 - up, uTaperCurve);

  float core = exp(-across * across * 160.0);
  float glow = exp(-across * across * 22.0);
  float halo = exp(-across * across * 4.5) * (1.0 - across);

  float rootFade = smoothstep(0.0, 0.012, up);
  float top = 1.0 - smoothstep(0.25, 1.0, up);
  top *= top;
  float flare = exp(-up * 40.0) * 1.6;

  float bands = smoothstep(0.55, 1.0, sin(vRise * 0.22 - uTime * uStreakSpeed));
  float shimmer = 0.85 + 0.15 * beaconNoise(vRise * 0.08 + uTime * 2.3);

  float body = (core + glow * 0.55 + halo * 0.28) * shimmer;
  body += bands * (glow * 0.6 + halo * 0.15);
  body *= rootFade * (top + flare * glow);

  vec3 hot = mix(uColor, vec3(1.0), 0.75);
  vec3 color = mix(uColor * 1.1, hot, clamp(core + flare * core, 0.0, 1.0));
  float strength = body * uOpacity;
  float alpha = clamp((core * 0.85 + glow * 0.35) * mix(0.35, 1.0, uDay), 0.0, 1.0)
              * rootFade * (top + flare * glow) * uOpacity;
  float gain = uIntensity * mix(1.35, 0.9, uDay);
  gl_FragColor = glowFog(vec4(color * strength * gain, alpha));

  #include <colorspace_fragment>
}
