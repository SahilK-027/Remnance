varying vec2 vSpot; // metres from the maze centre
varying vec3 vWorld;
void main() {
  vSpot = position.xz;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
