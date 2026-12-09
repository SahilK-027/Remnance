uniform float uMaxHeight;

varying float vElevation;
varying vec3 vNormal;
varying vec2 vUv;
varying vec2 vLocal;

void main() {
  vUv = uv;
  vLocal = position.xz;
  vElevation = position.y / uMaxHeight;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
