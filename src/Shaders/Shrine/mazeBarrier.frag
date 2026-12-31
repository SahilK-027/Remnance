uniform float uTime;
uniform vec3 uColor;
uniform vec3 uHot;
uniform float uShown; // 0 gone, 1 closed, cells grow from the floor and the jambs
uniform float uBreak; // 0 whole, 1 gone, cells leave from the middle outward
uniform vec2 uSize;
uniform float uKnock; // seconds since the signal reached it, large when quiet
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vView;
#include ../Chunks/planeNoise.glsl;
#include ../Chunks/hexCell.glsl;

vec4 layer(vec2 spot, float scale, float strength) {
  vec3 hex = hexCell(spot / scale);
  vec2 middle = hex.yz * scale;
  float random = planeHash(hex.yz + 3.1);
  vec2 fromCore = (middle - vec2(0.0, uSize.y * 0.42)) / vec2(uSize.x * 0.5, uSize.y * 0.58);
  float outward = clamp(length(fromCore) / 1.42, 0.0, 1.0);
  float grow = smoothstep(0.0, 0.3, uShown * 1.3 - clamp(middle.y / uSize.y, 0.0, 1.0) * 0.85 - random * 0.1);
  float leave = smoothstep(0.0, 0.32, uBreak * 1.45 - outward * 0.95 - random * 0.12);
  float size = grow * (1.0 - leave);
  if (size <= 0.001) return vec4(0.0);
  float edge = hex.x / 0.5;
  float cell = smoothstep(size, size - 0.05, edge);
  float rim = smoothstep(size - 0.16, size - 0.015, edge) * cell;
  float soft = smoothstep(size - 0.7, size, edge) * cell;
  float moving = max(4.0 * leave * (1.0 - leave), 4.0 * grow * (1.0 - grow));
  float breathe = 0.8 + 0.2 * sin(uTime * 1.7 + random * 6.283);
  float band = fract(spot.y * 0.16 - uTime * 0.13);
  float sweep = smoothstep(0.0, 0.16, band) * smoothstep(0.5, 0.16, band);
  float glow = rim * (0.55 + sweep * 0.55) + soft * 0.16 * breathe + cell * 0.035;
  glow += moving * (rim * 1.3 + cell * 0.22);
  float ring = length(spot - vec2(0.0, 0.2)) - uKnock * 9.0;
  float knock = exp(-ring * ring * 1.6) * exp(-uKnock * 2.2);
  glow += knock * (rim * 1.6 + soft * 0.5);
  return vec4(glow, clamp(sweep * rim * 0.5 + moving * 0.55 + knock * 0.7, 0.0, 1.0), cell, 0.0) * strength;
}

void main() {
  vec2 spot = vec2((vUv.x - 0.5) * uSize.x, vUv.y * uSize.y);
  vec3 view = normalize(vView);
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), vNormal));
  float facing = max(abs(dot(view, vNormal)), 0.22);
  vec2 shift = -vec2(dot(view, side), view.y) / facing * 0.22;
  vec4 front = layer(spot, 0.62, 1.0);
  vec4 back = layer(spot + shift, 0.62, 0.38);
  float whole = smoothstep(0.0, 0.25, uShown) * (1.0 - smoothstep(0.1, 0.75, uBreak));
  float jamb = exp(-(uSize.x * 0.5 - abs(spot.x)) * 3.2);
  float foot = exp(-spot.y * 1.9);
  float top = smoothstep(uSize.y, uSize.y * 0.86, spot.y);
  float mist = planeFbm(vec2(spot.x * 0.7, spot.y * 0.4 - uTime * 0.22)) ;
  float frame = (jamb * 0.32 + foot * 0.55) * (0.6 + 0.8 * mist) * whole;
  float body = (front.x + back.x) * mix(1.0, 1.5, foot) + frame;
  vec3 color = mix(uColor, uHot, clamp(front.y + back.y * 0.5, 0.0, 1.0)) * body * top;
  float cover = (max(front.z, back.z) * 0.24 + foot * 0.3 * whole + mist * 0.1 * whole) * top;
  if (max(color.g, cover) < 0.003) discard;
  gl_FragColor = vec4(color, clamp(cover, 0.0, 0.7));
  #include <colorspace_fragment>
}
