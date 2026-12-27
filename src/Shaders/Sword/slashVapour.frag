uniform float uSeed;

#include ./shared.glsl;

const vec3 BLACK = vec3(0.0024, 0.0018, 0.0030);
const vec3 WINE = vec3(0.0116, 0.0030, 0.0070);

void main() {
  float age = vTrace.y;
  float across = vAcross;
  float rise = age * 1.6;
  float flow = vTrace.x * 0.8 - age * 0.48;
  float seed = uSeed + 7.0;
  float warpA = ripple(vec2(flow * 0.9, across * 1.3 + rise * 0.35), seed, 1.5, 0.0);
  float warpB = ripple(vec2(flow * 0.8, across * 1.2 + rise * 0.35), seed + 5.0, 1.6, 0.0);
  float puff = ripple(vec2(flow * 0.8 + warpA * 1.5, across * 4.6 + warpB * 3.6 + rise * 0.25), seed + 12.0, 1.45, 1.3);
  float value = puff + (sin(across * 3.14159265) - 0.5) * 0.34 - 0.005;
  value -= 0.2 * smoothstep(0.26, 0.42, across) * (1.0 - smoothstep(0.74, 0.88, across)) * (1.0 - smoothstep(0.45, 0.8, age));
  value -= 0.54 * pow(age, 1.3) + 0.5 * (1.0 - smoothstep(0.02, 0.16, age)) + 0.1 * (1.0 - smoothstep(0.12, 0.42, age));
  value -= 1.3 * (1.0 - vTrace.z * grown(vTrace.w, age));
  float cover = smoothstep(0.03, 0.045 + fwidth(value), value) * (1.0 - smoothstep(0.9, 1.0, age)) * smoothstep(0.05, 0.32, facing());
  if (cover < 0.004) discard;
  float heat = value - age * 0.1;
  vec3 color = heat > 0.3 ? C_3D0B22 : heat > 0.2 ? WINE : BLACK;
  gl_FragColor = paintOutput(paintColor(color) * cover, cover, vec3(0.0));
}
