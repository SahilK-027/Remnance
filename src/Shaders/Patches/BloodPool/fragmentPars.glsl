varying vec2 vPoolUv;
uniform float uGrow; // 0..1 spread
uniform float uDry; // 0 wet, 1 set
uniform float uAlpha;
uniform float uSeed;
uniform float uTime; // s
uniform float uFlowProgress; // 0..1 rivulet creep
uniform float uPad; // quad size over pool size
uniform vec3 uFlow; // xy downhill direction in quad space, z slope 0..1
uniform vec3 uFlowShape; // stretch, fingers, wobble
float poolDepthLit = 0.0;

float poolHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float poolNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(poolHash(i), poolHash(i + vec2(1.0, 0.0)), u.x),
    mix(poolHash(i + vec2(0.0, 1.0)), poolHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float poolFbm(vec2 p) {
  float sum = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += amplitude * poolNoise(p);
    p = p * 2.03 + 17.1;
    amplitude *= 0.5;
  }
  return sum;
}
