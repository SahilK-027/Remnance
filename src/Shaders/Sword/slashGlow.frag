uniform float uFull;

varying float vLayer;
varying float vLine;

#include ./shared.glsl;

const vec3 C_9A0C28 = vec3(0.3231, 0.0037, 0.0212);
const vec3 C_C41430 = vec3(0.5520, 0.0070, 0.0296);
const vec3 C_DC2038 = vec3(0.7157, 0.0144, 0.0395);
const vec3 C_9A1030 = vec3(0.3231, 0.0052, 0.0296);
const vec3 C_CF2040 = vec3(0.6240, 0.0144, 0.0513);
const vec3 C_E62C42 = vec3(0.7913, 0.0252, 0.0545);
const vec3 C_FF625C = vec3(1.0, 0.1221, 0.1070);
const vec3 C_FFA092 = vec3(1.0, 0.3515, 0.2874);
const vec3 C_FFCCBE = vec3(1.0, 0.6038, 0.5149);

vec3 lineColor(float heat) {
  vec3 color = mix(C_9A1030, C_CF2040, clamp(heat / 0.35, 0.0, 1.0));
  color = mix(color, C_E62C42, clamp((heat - 0.35) / 0.27, 0.0, 1.0));
  color = mix(color, C_FF625C, clamp((heat - 0.62) / 0.18, 0.0, 1.0));
  color = mix(color, C_FFA092, clamp((heat - 0.8) / 0.12, 0.0, 1.0));
  return mix(color, C_FFCCBE, clamp((heat - 0.92) / 0.08, 0.0, 1.0));
}

void main() {
  float age = vTrace.y;
  float middle = roundness();
  if (vLayer > 1.5) {
    float cover = smoothstep(0.02, 0.55, middle) * (1.0 - smoothstep(0.45, 0.72, age)) * smoothstep(0.002, 0.009, vLine);
    if (cover < 0.004) discard;
    gl_FragColor = vec4(paintColor(lineColor(middle - age * 0.55)) * cover, cover);
    return;
  }
  float power = vTrace.z * vTrace.z * smoothstep(0.05, 0.9, grown(vTrace.w, age)) * smoothstep(0.0, 0.35, vAhead) * (1.0 - smoothstep(0.05, 0.72, age));
  float square = middle * middle;
  float shape = vLayer < 0.5 ? square * square * 0.13 : square * middle * 0.87; // the tight one a little over Blender, it loses that much in the tone mapping
  vec3 color = mix(mix(C_9A0C28, C_C41430, min(middle / 0.6, 1.0)), C_DC2038, clamp((middle - 0.6) / 0.4, 0.0, 1.0));
  gl_FragColor = vec4(color * (power * shape * (0.85 - 0.3 * uFull) / PAINT_EXPOSURE), 0.0); // no cover, so it only adds light
}
