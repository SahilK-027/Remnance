uniform vec2 uSize;
varying vec2 vUv;
varying float vSeed;

void main() {
  vUv = uv;
  vec4 centre = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vSeed = fract(dot(instanceMatrix[3].xz, vec2(0.37, 0.71))) * 100.0;
  centre.xy += vec2((uv.x - 0.5) * uSize.x, uv.y * uSize.y);
  gl_Position = projectionMatrix * centre;
}
