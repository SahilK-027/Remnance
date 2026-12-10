uniform float uRing;
uniform vec2 uRadius;
varying vec2 vUv;

void main() {
  vUv = uv;
  if (uRing > 0.5) {
    vUv = vec2(
      atan(position.y, position.x) / 6.2832 + 0.5,
      (length(position.xy) - uRadius.x) / (uRadius.y - uRadius.x)
    );
  }
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
