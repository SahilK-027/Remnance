uniform float uHeat; // 0 idle to 1 full boil
varying vec2 vPoint; // scene units across and up from the card's foot
varying vec2 vSize;
varying float vSeed;

void main() {
  vec3 foot = instanceMatrix[3].xyz;
  vSize = vec2(instanceMatrix[0].x, instanceMatrix[1].y) * vec2(1.0, 0.86 + uHeat * 0.14);
  vPoint = vec2(uv.x - 0.5, uv.y) * vSize;
  vSeed = dot(foot.xz, vec2(13.7, 7.1));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(foot + vec3(vPoint, 0.0), 1.0);
}
