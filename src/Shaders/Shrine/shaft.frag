uniform float uTime;
uniform float uOpacity;
uniform float uFloor;
uniform vec3 uColor;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorld;
varying float vSeed;

#include ../Chunks/glowFloor.glsl;

void main() {
  float facing = pow(abs(dot(normalize(vNormal), normalize(cameraPosition - vWorld))), 3.0);
  float along = mix(uFloor, 1.0, pow(vUv.y, 1.35));
  float base = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.8, 1.0, vUv.y));
  float streak = 0.6 + 0.4 * sin(vUv.x * 38.0 + vSeed + uTime * 0.25) * sin(vUv.y * 5.0 - uTime * 0.35 + vSeed);
  float breathe = 0.82 + 0.18 * sin(uTime * 0.6 + vSeed);
  gl_FragColor = liftGlow(vec4(uColor, facing * base * along * streak * breathe * uOpacity));
  #include <colorspace_fragment>
}
