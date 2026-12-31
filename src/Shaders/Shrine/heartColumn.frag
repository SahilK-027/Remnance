uniform float uTime;
uniform float uOpacity;
uniform vec3 uColor;
varying vec2 vUv; // y 0 at the base, 1 at the top
varying vec3 vNormal;
varying vec3 vWorld;

#include ../Chunks/glowFloor.glsl;

void main() {
  float fade = pow(1.0 - vUv.y, 1.6);
  float base = (1.0 - smoothstep(0.0, 0.12, vUv.y)) * 0.22;
  float streak = 0.55 + 0.45 * sin(vUv.x * 40.0 + vUv.y * 5.0 - uTime * 2.2);
  float rise = 0.7 + 0.3 * sin(vUv.y * 9.0 - uTime * 3.0);
  float edge = pow(abs(dot(normalize(vNormal), normalize(cameraPosition - vWorld))), 1.4);
  float alpha = (fade * 0.42 * streak * rise + base) * uOpacity * edge;
  gl_FragColor = liftGlow(vec4(uColor, alpha));
  #include <colorspace_fragment>
}
