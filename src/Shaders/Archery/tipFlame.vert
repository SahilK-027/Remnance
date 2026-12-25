uniform vec3 uAxis; // where the arrow points, in its own space

varying vec2 vUv;
varying vec2 vPlace; // sprite sizes from the centre, x along the arrow

const float AHEAD = 0.36; // sprite sizes the flame reaches in front of its centre
const float LENGTH = 1.6; // sprite sizes from front to back
const float WIDTH = 0.72;
const float LEAST_LENGTH = 0.45; // share of its length kept when seen straight from the front

void main() {
  vUv = uv;
  vec3 centre = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 forward = (modelViewMatrix * vec4(uAxis, 0.0)).xyz;
  float size = length(forward);
  vec3 view = normalize(centre);
  vec3 along = forward / size;
  along -= view * dot(view, along);
  float seen = length(along);
  along = seen > 0.001 ? along / seen : vec3(0.0, 1.0, 0.0);
  vec3 side = cross(along, view);
  vPlace = vec2((position.x - 0.5) * LENGTH + AHEAD, position.y * WIDTH);
  float ahead = vPlace.x * max(seen, LEAST_LENGTH);
  gl_Position = projectionMatrix * vec4(centre + (along * ahead + side * vPlace.y) * size, 1.0);
}
