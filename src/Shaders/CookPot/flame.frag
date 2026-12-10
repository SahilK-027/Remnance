uniform float uTime;
uniform float uHeat;
uniform float uSeed;
uniform float uBase;
uniform float uFall;
varying vec2 vUv;

float hash(vec2 point) {
  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);
}

float valueNoise(vec2 point) {
  vec2 cell = floor(point);
  vec2 local = fract(point);
  local = local * local * (3.0 - 2.0 * local);
  return mix(
    mix(hash(cell), hash(cell + vec2(1.0, 0.0)), local.x),
    mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), local.x),
    local.y
  );
}

float fbm(vec2 point) {
  float amplitude = 0.5;
  float sum = 0.0;
  for (int octave = 0; octave < 4; octave++) {
    sum += amplitude * valueNoise(point);
    point = point * 2.07 + 11.3;
    amplitude *= 0.5;
  }
  return sum;
}

void main() {
  float time = floor(uTime * 12.0) / 12.0;
  float angle = vUv.x * 6.2832;
  vec2 around = vec2(cos(angle), sin(angle)) * 2.6 + uSeed;
  float body = fbm(vec2(around.x * 2.2 + around.y, around.y * 2.2 - around.x) + vec2(0.0, vUv.y * 1.6 - time * 1.9));
  float lick = fbm(around * 3.5 + vec2(time * 0.6, vUv.y * 4.0 - time * 3.2));
  float reach = 1.0 + uHeat * 0.45;
  float flame = body + lick * 0.7 + uBase - vUv.y * (uFall / reach);
  flame -= step(0.62, valueNoise(vec2(vUv.x * 46.0 + uSeed, vUv.y * 9.0 - time * 6.0))) * 0.16 * vUv.y;
  if (flame < 0.5) discard;
  vec3 red = vec3(0.93, 0.25, 0.14);
  vec3 orange = vec3(1.0, 0.56, 0.3);
  vec3 cream = vec3(1.0, 0.9, 0.68);
  vec3 colour = flame > 1.22 ? cream : flame > 0.82 ? orange : red;
  gl_FragColor = vec4(colour, 1.0);
}
