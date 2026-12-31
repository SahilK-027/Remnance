varying vec3 vPlace;
varying vec3 vFace;
varying vec3 vView;
varying float vEdge;
varying float vHeight;
varying float vTime;
varying float vTake;
flat varying int vRegion;

#include <common>
#include <fog_pars_fragment>

const vec3 LIGHT = vec3(-0.58, 0.68, 0.45); // painted light from the upper left

float innerShard(vec3 inside) {
  float facet = abs(fract(dot(inside, vec3(2.3, 1.9, 1.5))) - 0.5) * 2.0;
  float cut = abs(fract(dot(inside, vec3(-1.9, 2.1, 2.2)) + 0.3) - 0.5) * 2.0;
  float soft = fwidth(facet) + fwidth(cut) + 0.015;
  return smoothstep(0.55, 0.55 + soft, facet) - smoothstep(0.6, 0.6 + soft, cut);
}

vec3 lowerColor(float down) {
  vec3 color = mix(palette(vRegion, DEEP), palette(vRegion, BODY), smoothstep(0.0, 0.42, down));
  return mix(color, palette(vRegion, TIP), smoothstep(0.36, 0.95, down));
}

vec3 shoulderColor(float up) {
  vec3 body = palette(vRegion, BODY);
  vec3 crown = mix(palette(vRegion, TIP), palette(vRegion, PALE), 0.55);
  vec3 color = mix(mix(palette(vRegion, DEEP), body, 0.45), body * 1.25, smoothstep(0.0, 0.45, up));
  return mix(color, crown, smoothstep(0.35, 1.0, up) * 0.85);
}

void main() {
  float ragged = (planeNoise(vPlace.xy * 14.0 + vPlace.zz * 9.0) - 0.5) * 0.09;
  float above = vPlace.y - meltLine(vTake) + ragged;
  if (vTake > 0.0 && above < 0.0) discard;

  vec3 body = palette(vRegion, BODY);
  vec3 pale = palette(vRegion, PALE);
  vec3 view = normalize(vView);
  vec3 face = normalize(vFace) * (gl_FrontFacing ? 1.0 : -1.0);
  float toView = max(dot(face, view), 0.0);
  float lit = dot(face, LIGHT);
  vec3 inside = vPlace + refract(-view, face, 0.62) * 0.2;
  float shard = innerShard(inside);
  float wave = 0.09 * sin(vPlace.y * 7.0 - vTime * 1.1);

  float down = clamp(0.1 - vHeight * 0.95 + wave + shard * 0.12 + lit * 0.12, 0.0, 1.0);
  float up = clamp(vHeight - 0.12 + lit * 0.5 + shard * 0.16 + wave, 0.0, 1.0);
  float crown = clamp(0.5 + lit * 0.5 + shard * 0.1, 0.0, 1.0);
  vec3 color = mix(lowerColor(down), shoulderColor(up), smoothstep(0.02, 0.2, face.y));
  color = mix(color, mix(body, pale, crown), smoothstep(0.5, 0.62, face.y));

  float away = smoothstep(0.25, -0.7, lit) * 0.6 * (1.0 - smoothstep(0.55, 1.0, down) * 0.6);
  color = mix(color, palette(vRegion, SHADE) * (0.55 + 0.9 * down), away);

  float low = inside.y + 0.1;
  float heart = exp(-dot(inside.xz, inside.xz) * 30.0 - low * low * 9.0);
  color += body * heart * (0.32 + 0.1 * sin(vTime * 2.0));

  float sweep = fract(vTime * 0.13) * 6.0 - 1.4;
  float sheen = 1.0 - smoothstep(0.0, 0.1, abs(vPlace.y + vPlace.x * 0.8 - sweep));
  color += pale * sheen * 0.35;
  color += body * pow(1.0 - toView, 3.0) * 0.4;

  float width = mix(0.002, 0.0045, smoothstep(0.0, 0.7, toView));
  float line = 1.0 - smoothstep(width, width + fwidth(vEdge) * 1.5, vEdge);
  vec3 edge = mix(palette(vRegion, TIP), mix(pale, vec3(1.0), 0.25), smoothstep(-0.9, 0.05, vHeight));
  color = mix(color, edge, line * 0.9);
  color = mix(color, vec3(1.15), vTake > 0.0 ? exp(-above * 16.0) * 0.85 : 0.0);
  gl_FragColor = vec4(color, 1.0);

  #include <fog_fragment>
}
