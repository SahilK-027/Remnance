attribute float aU; // m of arc length along the border run

varying vec3 vWorldPosition;
varying float vU;

void main() {
  vWorldPosition = position;
  vU = aU;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
