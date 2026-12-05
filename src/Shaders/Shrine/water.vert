varying vec3 vWorld;
varying vec3 vRest; // world position before the waves move it
varying vec3 vView;
varying vec4 vClip; // screen position, for sampling the view under the pool

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vRest = world.xyz;
  world.xyz += waveOffset(world.xz);
  vWorld = world.xyz;
  vView = cameraPosition - world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
  vClip = gl_Position;
}
