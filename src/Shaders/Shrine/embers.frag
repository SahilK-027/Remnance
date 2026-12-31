uniform vec3 uCore;
uniform vec3 uBright;
uniform float uOpacity;

varying float vBright;

#include ../Chunks/glowFloor.glsl;

void main() {
  float reach = length(gl_PointCoord - 0.5) * 2.0;
  if (reach > 1.0) discard;
  vec3 color = mix(uCore, uBright, smoothstep(0.2, 0.45, reach));
  float alpha = reach < 0.2 ? mix(1.0, 0.9, reach / 0.2)
              : reach < 0.45 ? mix(0.9, 0.55, (reach - 0.2) / 0.25)
              : reach < 0.75 ? mix(0.55, 0.15, (reach - 0.45) / 0.3)
              : mix(0.15, 0.0, (reach - 0.75) / 0.25);
  gl_FragColor = liftGlow(vec4(color * vBright, alpha * uOpacity));

  #include <colorspace_fragment>
}
