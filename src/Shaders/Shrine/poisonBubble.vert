uniform float uTime;
attribute vec3 aSeed; // phase, cycles per s, radius in m
varying vec3 vNormal;
varying vec3 vWorld;
varying float vLife;

void main() {
  float life = fract(uTime * aSeed.y + aSeed.x);
  vLife = life;
  float swell = smoothstep(0.0, 0.7, life) * (1.0 - smoothstep(0.74, 0.78, life));
  float wobble = 1.0 + 0.06 * sin(uTime * 7.0 + aSeed.x * 40.0) * swell;
  vec3 point = position * aSeed.z * swell;
  point.xz *= wobble;
  point.y *= 0.75 / wobble;
  vec4 world = modelMatrix * instanceMatrix * vec4(point, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
