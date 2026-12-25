uniform float uTime;

varying float vAlong; // 0 feathers, 1 tip
varying float vSide;
varying float vStrand;

const float TURNS = 4.6; // angle each wisp winds around the shaft
const float SPIN = 1.6; // rad per second
const float REACH = 0.085; // furthest from the shaft, share of the arrow's length
const float WIDTH = 0.011;

vec3 wispPoint(float along) {
  float angle = position.z * 2.094 + along * TURNS + uTime * SPIN;
  float reach = REACH * pow(max(sin(3.1416 * clamp(along, 0.0, 1.0)), 0.0), 0.7);
  return vec3(cos(angle) * reach, sin(angle) * reach, mix(0.02, 1.03, along));
}

void main() {
  vAlong = position.x;
  vSide = position.y;
  vStrand = position.z;
  vec3 here = (modelViewMatrix * vec4(wispPoint(vAlong), 1.0)).xyz;
  vec3 next = (modelViewMatrix * vec4(wispPoint(vAlong + 0.01), 1.0)).xyz;
  vec3 across = normalize(cross(next - here, here));
  float size = length(modelViewMatrix[2].xyz) * WIDTH * sin(3.1416 * vAlong);
  gl_Position = projectionMatrix * vec4(here + across * position.y * size, 1.0);
}
