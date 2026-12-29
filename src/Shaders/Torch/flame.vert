uniform vec2 uSize;
uniform float uFoot; // from the cloth's middle down to the card's foot
uniform float uClear; // toward the camera, so the flame wraps the cloth's near side
uniform vec2 uShare; // width and height left in rain or snowfall, 1 when dry
uniform vec3 uLean; // distance the tip trails behind
varying vec2 vUv;

void main() {
  vUv = uv;
  vec3 origin = modelMatrix[3].xyz;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 cameraUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 up = normalize(mix(vec3(0.0, 1.0, 0.0), cameraUp, 0.4));
  vec3 point = origin + right * position.x * uSize.x * uShare.x;
  point += up * (uv.y * uSize.y - uFoot) * uShare.y;
  point += uLean * uv.y * uv.y * uShare.y;
  point += normalize(cameraPosition - origin) * uClear;
  gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.0);
}
