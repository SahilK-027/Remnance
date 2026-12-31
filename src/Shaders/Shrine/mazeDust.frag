uniform vec3 uDust;
varying vec2 vUv;
varying float vAge;
varying float vRandom;
varying float vShow;
#include ../Chunks/planeNoise.glsl;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float lumps = planeFbm(p * 1.7 + vRandom * 31.0 + vec2(0.0, -vAge * 0.8));
  float body = 1.0 - length(p) + (lumps - 0.5) * 0.7;
  float wear = vAge * 0.55;
  float alpha = smoothstep(wear, wear + 0.95, body) * smoothstep(1.0, 0.35, length(p));
  alpha *= smoothstep(0.0, 0.12, vAge) * (1.0 - smoothstep(0.45, 1.0, vAge)) * 0.42 * vShow;
  if (alpha < 0.004) discard;
  vec3 lit = uDust * (0.75 + 0.5 * lumps);
  gl_FragColor = vec4(lit, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * alpha, alpha);
}
