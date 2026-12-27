uniform float uSeed;

#include ./shared.glsl;

vec3 heatColor(float heat) {
  vec3 color = mix(C_0A060A, C_14070F, clamp(heat / 0.15, 0.0, 1.0));
  color = mix(color, C_3D0B22, clamp((heat - 0.15) / 0.02, 0.0, 1.0));
  color = mix(color, C_660F2C, clamp((heat - 0.17) / 0.11, 0.0, 1.0));
  color = mix(color, C_8A1030, clamp((heat - 0.28) / 0.02, 0.0, 1.0));
  color = mix(color, C_A3142F, clamp((heat - 0.3) / 0.12, 0.0, 1.0));
  color = mix(color, C_CF2740, clamp((heat - 0.42) / 0.02, 0.0, 1.0));
  color = mix(color, C_DC2640, clamp((heat - 0.44) / 0.22, 0.0, 1.0));
  color = mix(color, C_EE3044, clamp((heat - 0.66) / 0.14, 0.0, 1.0));
  color = mix(color, C_FA4A50, clamp((heat - 0.8) / 0.1, 0.0, 1.0));
  color = mix(color, C_FF7468, clamp((heat - 0.9) / 0.025, 0.0, 1.0));
  return mix(color, C_FFA48E, clamp((heat - 0.925) / 0.075, 0.0, 1.0));
}

void main() {
  float age = vTrace.y;
  if (age > 0.95) discard;
  float strength = vTrace.z;
  float across = vAcross;
  float soft = fwidth(across); // one screen pixel, so fine edges stay smooth
  float along = vTrace.x * 0.8;
  float flow = along - age * 0.7;
  float near = 1.0 - smoothstep(0.0, 0.14, age);
  float start = grown(vTrace.w, age);
  float tip = pow(1.0 - start, 1.5);

  float outline = min(0.9 + 0.42 * ripple(vec2(along * 0.62, 0.0), uSeed + 41.0, 1.5, 0.0) + 0.13 * ripple(vec2(along * 2.6, 0.0), uSeed + 47.0, 1.5, 1.0), 0.985);
  outline = mix(outline, 0.995, near) - tip * 0.24;

  float warpA = ripple(vec2(flow * 0.42, across * 0.8), uSeed, 1.5, 0.0);
  float warpB = ripple(vec2(flow * 0.55, across), uSeed + 9.3, 1.6, 0.5);
  vec2 cloth = vec2(flow * 0.32 + warpA * 0.75, across + warpB);
  float fold = ripple(vec2(cloth.x, cloth.y * 3.6), uSeed + 3.1, 1.35, 1.2);
  float silk = sin(cloth.y * 13.0 + warpA * 9.0 + flow * 1.1);
  float vein = ripple(vec2(cloth.x * 1.1, cloth.y * 5.2), uSeed + 21.0, 1.4, 0.5);
  float thin = fwidth(vein);
  float thread = (1.0 - smoothstep(0.0, 0.022 + thin, abs(vein))) * 0.022 / (0.022 + thin); // under a pixel it dims instead of breaking into dots
  float heat = 0.8 - 0.86 * pow(age, 0.8) + 1.8 * fold + 0.08 * silk - 0.42 * (1.0 - across);
  heat += 0.17 * (1.0 - smoothstep(0.0, 0.16, age + fold * 0.18)) + 0.24 * thread * (1.0 - smoothstep(0.25, 0.6, age));

  float finger = ripple(vec2(flow * 0.42 + warpA * 0.5, across * 6.2 + warpB * 2.2), uSeed + 17.0, 1.5, 2.5);
  float inner = 0.1 + 0.95 * pow(age, 1.3) - 0.42 * near * start + tip + 1.3 * (1.0 - strength);
  float body = smoothstep(0.0, 0.02 + soft, across + finger * 1.7 * smoothstep(0.0, 0.3, start) - inner);
  float gap = smoothstep(0.08, 0.34, ripple(vec2(along * 0.85, across * 1.6), uSeed + 61.0, 1.5, 1.5) + age * 0.3);
  body *= 1.0 - smoothstep(-0.012 - soft, 0.0, across - (outline - 0.17 * gap + finger * age * 0.55));

  float on = smoothstep(-0.3, -0.02, ripple(vec2(along * 1.9, 0.0), uSeed + 71.0, 1.5, 1.0) - age * 0.75) * strength;
  float rimWidth = (0.012 + 0.075 * (0.5 + ripple(vec2(along * 1.3, 5.0), uSeed, 1.5, 0.0))) * on * start;
  float rim = smoothstep(0.0, 0.008 + soft, across - outline + rimWidth) * (1.0 - smoothstep(-0.008 - soft, 0.0, across - outline)) * smoothstep(0.04, 0.1, on);
  heat = mix(heat, 1.02 - age * 1.05, rim);

  float cover = max(body, rim) * smoothstep(0.02, 0.1, start) * (1.0 - smoothstep(0.8, 0.95, age)) * smoothstep(0.03, 0.24, facing());
  if (cover < 0.004) discard;
  gl_FragColor = paintOutput(paintColor(heatColor(heat)) * cover, cover, vec3(0.0));
}
