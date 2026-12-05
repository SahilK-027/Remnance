varying vec2 vUv;
varying vec2 vPlane; // m from the plane centre

void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vPlane = world.xz - (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
