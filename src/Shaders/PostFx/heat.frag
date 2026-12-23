uniform sampler2D uBodies;
uniform highp sampler2D uBodyDepth;
uniform mat4 uClipToWorld;
uniform float uMidtone;
uniform float uGlow;
uniform float uPatches;
uniform float uWarmUp;
uniform vec3 uSunDirection;
uniform float uSunVisible;
uniform vec3 uViewForward;

const float SUN_DISC = 0.06; // matches the size of the sun mesh in Sun.ts
const float SUN_HALO = 0.07;
const float SKY_FROM = 1900.0; // just short of the cloud dome, which writes depth in front of the sun
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
const float COLD_TOP = 0.5; // the land and sky never read warmer than this, patches aside
const float BODY_EDGE = 0.56;
const float SHARPEN = 0.9;
const float PATCH_SIZE = 14.0;
const float PATCH_FAR = 400.0; // m, patches have faded out
const float DEPTH_SLACK = 0.02; // m, plus a share of the distance
const float GLOW_NEAR = 0.006; // uv by height
const float GLOW_MID = 0.016; // uv by height
const float GLOW_FAR = 0.032; // uv by height

vec3 heatColor(float heat) {
  vec3 color = mix(vec3(0.045, 0.04, 0.06), vec3(0.13, 0.08, 0.42), smoothstep(0.0, 0.16, heat));
  color = mix(color, vec3(0.42, 0.1, 0.56), smoothstep(0.14, 0.36, heat));
  color = mix(color, vec3(0.76, 0.14, 0.42), smoothstep(0.36, 0.54, heat));
  color = mix(color, vec3(1.0, 0.3, 0.1), smoothstep(0.54, 0.67, heat));
  color = mix(color, vec3(1.0, 0.72, 0.05), smoothstep(0.66, 0.82, heat));
  return mix(color, vec3(1.0, 0.99, 0.78), smoothstep(0.84, 1.0, heat));
}

float shade(vec3 color) {
  float luminance = max(dot(color, LUMA), 0.0);
  return luminance / (luminance + uMidtone);
}

float crispShade(vec3 color, vec2 spot) {
  float around = shade(texture2D(inputBuffer, spot + vec2(texelSize.x, 0.0)).rgb);
  around += shade(texture2D(inputBuffer, spot - vec2(texelSize.x, 0.0)).rgb);
  around += shade(texture2D(inputBuffer, spot + vec2(0.0, texelSize.y)).rgb);
  around += shade(texture2D(inputBuffer, spot - vec2(0.0, texelSize.y)).rgb);
  float own = shade(color);
  return clamp(own + (own - around * 0.25) * SHARPEN, 0.0, 1.0);
}

float hash(vec2 cell) {
  vec3 mixed = fract(vec3(cell.xyx) * 0.1031);
  mixed += dot(mixed, mixed.yzx + 33.33);
  return fract((mixed.x + mixed.y) * mixed.z);
}

float softNoise(vec2 spot) {
  vec2 cell = floor(spot);
  vec2 blend = smoothstep(0.0, 1.0, fract(spot));
  float near = mix(hash(cell), hash(cell + vec2(1.0, 0.0)), blend.x);
  float far = mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), blend.x);
  return mix(near, far, blend.y);
}

float patchAt(vec2 spot, float depth) {
  if (depth >= 1.0) return 0.0;
  vec4 world = uClipToWorld * vec4(vec3(spot, depth) * 2.0 - 1.0, 1.0);
  vec2 ground = (world.xz + world.y * 0.6) / world.w / PATCH_SIZE;
  float cloud = softNoise(ground) * 0.65 + softNoise(ground * 2.3 + 17.0) * 0.35;
  float fade = 1.0 - smoothstep(PATCH_FAR * 0.3, PATCH_FAR, -getViewZ(depth));
  return smoothstep(0.38, 0.72, cloud) * fade;
}

float sunAt(vec2 spot, float depth, float light) {
  if (uSunVisible <= 0.0) return 0.0;
  vec4 near = uClipToWorld * vec4(spot * 2.0 - 1.0, -1.0, 1.0);
  vec4 far = uClipToWorld * vec4(spot * 2.0 - 1.0, 0.998, 1.0);
  vec3 direction = normalize(far.xyz / far.w - near.xyz / near.w);
  float eyeDistance = -getViewZ(depth) / max(dot(direction, uViewForward), 0.01);
  if (eyeDistance < SKY_FROM) return 0.0;
  float away = distance(direction, uSunDirection);
  float disc = 1.0 - smoothstep(SUN_DISC * 0.96, SUN_DISC, away);
  float halo = 0.8 * exp(-max(away - SUN_DISC, 0.0) / SUN_HALO);
  float core = mix(0.88, 0.82, smoothstep(0.0, SUN_DISC, away));
  return max(halo * smoothstep(0.3, 0.7, light), core * disc) * uSunVisible;
}

float bodyAt(vec2 spot) {
  float body = texture2D(uBodies, spot).a;
  if (body <= 0.0) return 0.0;
  float bodyDistance = -getViewZ(texture2D(uBodyDepth, spot).r);
  float sceneDistance = -getViewZ(readDepth(spot));
  float slack = DEPTH_SLACK + bodyDistance * 0.004;
  return body * step(bodyDistance, sceneDistance + slack);
}

float ringAt(vec2 spot, float reach, float turn) {
  float sum = 0.0;
  for (int i = 0; i < 8; i++) {
    float angle = float(i) * 0.7854 + turn;
    sum += bodyAt(spot + vec2(cos(angle) / aspect, sin(angle)) * reach);
  }
  return sum * 0.125;
}

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  float light = crispShade(inputColor.rgb, uv);
  float cold = light * COLD_TOP;
  cold += patchAt(uv, depth) * uPatches * (0.4 + light);
  cold = max(cold, sunAt(uv, depth, light));

  float body = bodyAt(uv);
  float grain = hash(gl_FragCoord.xy);
  float reach = 0.8 + 0.3 * grain;
  float near = ringAt(uv, GLOW_NEAR * reach, grain * 0.79);
  float far = ringAt(uv, GLOW_MID * reach, grain * 0.79 + 0.26) * 0.6;
  far += ringAt(uv, GLOW_FAR * reach, grain * 0.79 + 0.52) * 0.4;

  float warm = BODY_EDGE + 0.08 * near + 0.06 * far + 0.34 * light;
  float glow = (near * 0.5 + far) * uGlow;
  float heat = mix(cold + glow * (1.0 - cold), warm, body);

  outputColor = vec4(heatColor(clamp(heat, 0.0, 1.0)) * uWarmUp, 1.0);
}
