uniform float uTime;

varying float vAlpha;
varying float vSeed;

float hash(float n) {
  return fract(sin(n * 127.1 + 74.7) * 43758.5453);
}

void main() {
  float id = float(gl_VertexID);
  float angle = hash(id + 0.1) * 6.2831853;
  float radius = 0.25 + hash(id + 0.2) * 0.95;
  float seed = hash(id + 0.4);
  float life = fract(hash(id + 0.3) + uTime * (0.12 + seed * 0.1));
  vec3 point = vec3(cos(angle) * radius, life * 2.2, sin(angle) * radius);
  point.xz *= 1.0 - life * 0.35;
  point.x += sin(uTime * 1.3 + seed * 20.0) * 0.12;
  point.z += cos(uTime * 1.1 + seed * 17.0) * 0.12;
  float twinkle = 0.55 + 0.45 * sin(uTime * (5.0 + seed * 6.0) + seed * 40.0);
  vAlpha = smoothstep(0.0, 0.15, life) * (1.0 - smoothstep(0.6, 1.0, life)) * twinkle;
  vSeed = seed;
  vec4 viewPosition = modelViewMatrix * vec4(point, 1.0);
  gl_PointSize = (14.0 + seed * 12.0) / -viewPosition.z;
  gl_Position = projectionMatrix * viewPosition;
}
