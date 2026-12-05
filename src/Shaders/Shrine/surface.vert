varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vView;

void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  #ifdef USE_INSTANCING
    world = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  #else
    vNormal = normalize(mat3(modelMatrix) * normal);
  #endif
  vWorld = world.xyz;
  vView = cameraPosition - world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
