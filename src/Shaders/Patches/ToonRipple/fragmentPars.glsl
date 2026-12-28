uniform sampler2D uField; // age, 0 on an outline, 1 in still water
uniform sampler2D uNoise;
uniform vec3 uColor;
uniform float uTime;
uniform float uOpacity;
uniform vec2 uFieldTexel;

varying vec2 vRippleUv;
varying vec2 vRippleWorld;

vec4 toonRippleColor() {
  if (texture2D(uField, vRippleUv).r > 0.80) discard;
  vec2 slow = texture2D(uNoise, vRippleWorld * 0.15 + uTime * vec2(0.006, -0.004)).rg;
  slow = clamp((slow - 0.5) * 2.2 + 0.5, 0.0, 1.0);
  float grain = texture2D(uNoise, vRippleWorld * 0.7).r - 0.5;
  vec2 texel = uFieldTexel * 0.9;
  float age = 0.25 * (texture2D(uField, vRippleUv + texel).r + texture2D(uField, vRippleUv - texel).r
    + texture2D(uField, vRippleUv + vec2(texel.x, -texel.y)).r + texture2D(uField, vRippleUv + vec2(-texel.x, texel.y)).r);
  float pixel = clamp(fwidth(age), 0.003, 0.08);

  float line = 1.0 - abs(age - 0.075) / (0.016 + 0.020 * slow.r) + grain * 0.9 - smoothstep(0.55, 0.85, slow.g) * 1.6;
  vec3 turn = fract(uTime * 0.26 + vec3(0.0, 1.0, 2.0) / 3.0);
  vec3 torn = vec3(slow.r, slow.g, 1.0 - slow.r);
  vec3 thick = max(0.026 * (1.0 - turn) * smoothstep(0.0, 0.12, turn), pixel * 0.7);
  vec3 rings = 1.0 - abs(age - (0.13 + turn * 0.52 + (torn.zxy - 0.5) * 0.07)) / thick;
  rings += grain * 0.6 - (torn - 0.36) * 5.5 - turn * 0.9 - (1.0 - smoothstep(0.0, 0.10, turn)) * 3.0;
  float foam = max(line, max(rings.x, max(rings.y, rings.z)));
  float edge = clamp(fwidth(foam) * 0.75, 0.02, 0.8);
  float alpha = smoothstep(-edge, edge, foam) * uOpacity;
  if (age < 0.012 || alpha < 0.02) discard;
  return vec4(uColor, alpha);
}
