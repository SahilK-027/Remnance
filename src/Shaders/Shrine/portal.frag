uniform float uTime;
uniform vec3 uBlob;
uniform vec3 uBase;
uniform vec3 uRim;
varying vec2 vUv;

float portalFbm(vec2 point) {
  float sum = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += amplitude * shrineNoise(point);
    point *= 2.03;
    amplitude *= 0.5;
  }
  return sum;
}

void main() {
  vec2 uv = vUv;
  vec2 warp = vec2(
    portalFbm(vec2(uv.y * 3.0 + uTime * 0.22, uv.x * 2.0)) - 0.5,
    portalFbm(vec2(uv.x * 2.5 + 7.3, uv.y * 2.0 - uTime * 0.15)) - 0.5);
  vec2 point = uv + warp * vec2(0.16, 0.08);
  float wide = portalFbm(vec2(point.x * 7.0, point.y * 2.0 + uTime * 0.45));
  float fine = portalFbm(vec2(point.x * 13.0 + 4.7, point.y * 3.5 + uTime * 0.85));
  float blend = wide * 0.6 + fine * 0.4;
  float streams = smoothstep(0.45, 0.72, blend);
  float filament = smoothstep(0.62, 0.78, blend);
  vec2 edge = abs(uv - 0.5) * 2.0;
  float breathe = 0.92 + 0.08 * sin(uTime * 0.7);
  float depth = clamp(max(edge.x, pow(edge.y, 1.5)) * breathe, 0.0, 1.0);
  float hollow = 1.0 - smoothstep(0.0, 0.55, length((uv - 0.5) * vec2(1.0, 1.6)));
  vec3 color = mix(uBase * 0.3, uBase, depth) * (1.0 - hollow * 0.7);
  color = mix(color, uBlob, streams * mix(0.35, 1.0, depth));
  color += mix(uBlob, uRim, 0.6) * filament * 0.55;
  vec2 glint = vec2(point.x * 14.0, uv.y * 22.0 - uTime * 1.6);
  vec2 cell = floor(glint);
  float pick = shrineHash(cell);
  vec2 centre = fract(glint) - vec2(shrineHash(cell + 1.3), shrineHash(cell + 2.7));
  float mote = smoothstep(0.35, 0.0, length(centre)) * step(0.82, pick) * (0.5 + 0.5 * sin(uTime * 4.0 + pick * 40.0));
  color += uRim * mote * (0.3 + streams * 0.7);
  float box = max(edge.x, edge.y);
  float lick = 0.05 * (portalFbm(vec2(uv.x * 6.0, uv.y * 6.0) + uTime * 0.5) - 0.5);
  float border = smoothstep(0.72 + lick, 0.98 + lick, box);
  float angle = atan(uv.y - 0.5, uv.x - 0.5);
  float travel = pow(0.5 + 0.5 * sin(angle - uTime * 1.2), 3.0);
  color += uRim * border * (0.35 + 0.12 * sin(uTime * 2.5 + uv.y * 8.0) + travel * 0.35);
  color *= 0.94 + 0.06 * sin(uTime * 1.6);
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
