attribute float aTake; // 0 to 1, swell and fade on pickup
attribute float aPhase;

varying vec3 vNormal;
varying vec3 vView;
varying vec3 vLocal;
varying vec3 vColor;
varying float vTake;
varying float vPhase;

#include <common>
#include <fog_pars_vertex>

void main() {
  vLocal = position;
  vColor = instanceColor;
  vTake = aTake;
  vPhase = aPhase;
  mat4 model = modelMatrix * instanceMatrix;
  vec4 world = model * vec4(position, 1.0);
  vNormal = normalize(mat3(model) * normal);
  vView = cameraPosition - world.xyz;
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;

  #include <fog_vertex>
}
