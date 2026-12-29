uniform vec3 uColor;
uniform vec3 uCoreColor;
uniform float uTime;

varying vec2 vUv; // x 0 back, 1 front
varying vec2 vPlace; // sprite sizes from the centre, x along the arrow

#include ../Chunks/planeNoise.glsl;

const vec3 EDGE_RED = vec3(0.7, 0.08, 0.01);

float wisps(vec2 point) {
  return planeNoise(point) * 0.5
    + planeNoise(point * vec2(2.1, 2.3) + 7.0) * 0.3
    + planeNoise(point * vec2(4.3, 4.9) + 19.0) * 0.2;
}

void main() {
  float behind = 1.0 - vUv.x;
  float side = vUv.y * 2.0 - 1.0;
  float rush = behind * 4.2 - uTime * 5.5;
  float bend = (planeNoise(vec2(rush * 0.6, 3.0)) - 0.5) * 0.5 * behind;
  float curl = (planeNoise(vec2(rush * 1.3, side * 2.5 + 11.0)) - 0.5) * 0.55 * smoothstep(0.1, 0.5, behind);
  float place = side + bend + curl;
  float torn = wisps(vec2(rush - abs(side) * 1.6, place * 4.5));
  float reach = 0.62 * sqrt(clamp(behind / 0.24, 0.0, 1.0)) * mix(1.0, 0.62, smoothstep(0.3, 1.0, behind));
  float inside = 1.0 - abs(place) / max(reach, 0.02);
  float loose = smoothstep(0.06, 0.45, behind);
  float density = inside + (torn - 0.5) * mix(0.5, 2.6, loose) - behind * 0.62;
  float body = smoothstep(-0.05, 0.75, density) * smoothstep(-0.35, 0.15, inside) * (1.0 - smoothstep(0.75, 1.0, behind));
  float core = smoothstep(0.35, 1.05, density) * (1.0 - smoothstep(0.3, 0.8, behind));
  vec3 color = mix(mix(EDGE_RED, uColor, smoothstep(0.05, 0.5, density)), uCoreColor, core);
  float alpha = body * mix(0.6, 0.95, core);
  float halo = 0.66 * exp(-pow(length(vPlace) * 9.4, 1.25)) * (1.0 - smoothstep(0.3, 0.36, length(vPlace)));
  vec3 light = color * alpha + mix(uColor, uCoreColor, halo) * halo;
  float cover = min(alpha + halo, 1.0);
  if (cover <= 0.004) discard;
  gl_FragColor = vec4(light / cover, cover);

  #include <colorspace_fragment>
}
