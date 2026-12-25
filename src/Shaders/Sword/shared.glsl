varying float vAcross;
varying vec4 vTrace;
varying float vAhead;
varying vec3 vNormal;
varying vec3 vView;

// Colours of the Blender slash, brought to linear light
const vec3 C_0A060A = vec3(0.0030, 0.0018, 0.0030);
const vec3 C_14070F = vec3(0.0070, 0.0021, 0.0048);
const vec3 C_3D0B22 = vec3(0.0467, 0.0033, 0.0160);
const vec3 C_660F2C = vec3(0.1329, 0.0048, 0.0252);
const vec3 C_8A1030 = vec3(0.2542, 0.0052, 0.0296);
const vec3 C_A3142F = vec3(0.3663, 0.0070, 0.0284);
const vec3 C_CF2740 = vec3(0.6240, 0.0203, 0.0513);
const vec3 C_DC2640 = vec3(0.7157, 0.0194, 0.0513);
const vec3 C_EE3044 = vec3(0.8550, 0.0296, 0.0578);
const vec3 C_FA4A50 = vec3(0.9560, 0.0685, 0.0802);
const vec3 C_FF7468 = vec3(1.0, 0.1746, 0.1384);
const vec3 C_FFA48E = vec3(1.0, 0.3712, 0.2705);

#include ../Archery/paint.glsl;

// Runs 0 to 1 over the start of a slash, so it grows out of a fine point
float grown(float run, float age) {
  return clamp(max(run, 0.0) / min(0.2 + age * 9.0, 2.3), 0.0, 1.0);
}

float facing() {
  return abs(dot(normalize(vNormal), normalize(vView)));
}

// 1 in the middle of a round shape, 0 at its outline
float roundness() {
  return max(0.0, -dot(normalize(vNormal), normalize(vView)));
}

vec2 slashGradient(vec2 cell) {
  float angle = 6.2831853 * fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
  return vec2(cos(angle), sin(angle));
}

float gradientNoise(vec2 point) {
  vec2 cell = floor(point);
  vec2 local = point - cell;
  vec2 ease = local * local * local * (local * (local * 6.0 - 15.0) + 10.0);
  float low = mix(dot(slashGradient(cell), local), dot(slashGradient(cell + vec2(1.0, 0.0)), local - vec2(1.0, 0.0)), ease.x);
  float high = mix(dot(slashGradient(cell + vec2(0.0, 1.0)), local - vec2(0.0, 1.0)), dot(slashGradient(cell + 1.0), local - 1.0), ease.x);
  return mix(low, high, ease.y) * 1.209; // as strong as Blender's noise
}

// Blender's noise texture around 0, with its scale and detail
float ripple(vec2 point, float seed, float scale, float detail) {
  vec2 at = (point + seed * vec2(3.7, 5.3)) * scale;
  float sum = gradientNoise(at);
  float size = 1.0;
  float weight = 1.0;
  for (int i = 1; i <= int(floor(detail)); i++) {
    weight *= 0.5;
    sum += gradientNoise(at * exp2(float(i))) * weight;
    size += weight;
  }
  float rest = fract(detail);
  if (rest > 0.0) {
    weight *= 0.5;
    float more = sum + gradientNoise(at * exp2(floor(detail) + 1.0)) * weight;
    return 0.5 * mix(sum / size, more / (size + weight), rest);
  }
  return 0.5 * sum / size;
}
