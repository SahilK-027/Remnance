attribute float aSeed;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorld;
varying float vSeed;

void main() {
  vUv = uv;
  vSeed = aSeed;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
