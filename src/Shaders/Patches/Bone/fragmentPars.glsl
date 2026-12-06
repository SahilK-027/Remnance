varying vec3 vBoneNormal;
varying vec3 vBonePosition;
uniform float uBoneUnder; // albedo kept on faces turned down, the crevices and jaw undersides
uniform float uBoneGlow; // self-lit share on faces turned up, so the bone stays pale under red light
uniform float uBoneStain; // 0 to 1 darkness of the painted blotches

float boneHash(vec3 cell) {
  return fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}

float boneNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(boneHash(i), boneHash(i + vec3(1, 0, 0)), f.x), mix(boneHash(i + vec3(0, 1, 0)), boneHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(boneHash(i + vec3(0, 0, 1)), boneHash(i + vec3(1, 0, 1)), f.x), mix(boneHash(i + vec3(0, 1, 1)), boneHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
