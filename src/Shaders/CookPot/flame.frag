uniform float uFlow; // eased clock, runs faster with heat
uniform float uHeat; // 0 idle to 1 full boil
uniform vec3 uCore;
uniform vec3 uBody;
uniform vec3 uRim;
varying vec2 vPoint;
varying vec2 vSize;
varying float vSeed;

float flameNoise(vec2 point) {
  return shrineNoise(point) * 0.68 + shrineNoise(point * 2.1 + 19.3) * 0.32;
}

void main() {
  float time = uFlow * 1.25;
  float height = vPoint.y / vSize.y;
  float across = abs(vPoint.x) / vSize.x * 2.0;
  vec2 point = vPoint;
  point.x += (shrineNoise(vec2(point.x * 1.6 + vSeed, point.y * 2.2 - time * 1.5)) - 0.5) * 0.5 * smoothstep(0.0, 0.5, point.y);
  float tongues = flameNoise(vec2(point.x * 4.6 + vSeed, point.y * 1.35 - time * 1.9));
  tongues = smoothstep(0.16, 0.84, tongues);
  float swell = shrineNoise(vec2(vPoint.x * 1.9 - vSeed, time * 0.9)) - 0.5;
  float need = mix(-0.5, 0.92, smoothstep(0.0, 0.95, height)) - swell * 0.22 - uHeat * 0.08;
  need += (across - 0.45) * 0.4;
  need += smoothstep(0.55, 1.0, across - (tongues - 0.5) * 0.2) * 1.1;
  float flame = tongues - need;
  float edge = max(fwidth(flame), 0.008) * 1.5;
  float rim = smoothstep(-0.1, -0.1 + edge, flame);
  float foot = smoothstep(0.02, 0.24, vPoint.y - across * across * 0.16 + (tongues - 0.5) * 0.2);
  float alpha = rim * foot * (1.0 - smoothstep(0.9, 1.0, height));
  if (alpha < 0.01) discard;
  vec3 color = mix(uRim, uBody, smoothstep(-0.07, 0.1, flame));
  color = mix(color, uCore, smoothstep(0.14, 0.62, flame));
  color = mix(color, uCore * vec3(1.0, 1.2, 1.9), smoothstep(0.6, 1.2, flame) * 0.9);
  alpha *= mix(0.72, 1.0, smoothstep(-0.08, 0.0, flame));
  gl_FragColor = vec4(color, alpha);
  #include <colorspace_fragment>
}
