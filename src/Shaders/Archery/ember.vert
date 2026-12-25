attribute vec3 aVelocity;
attribute float aBirth;
attribute float aLife;
attribute float aSize;

uniform float uTime;
uniform float uPointScale; // screen pixels one unit of size covers 1 m away
uniform float uGravity;

varying float vAge;
varying vec2 vHeading; // on screen, y down
varying float vStretch; // 1 a round ember, higher a flying streak

void main() {
  float age = uTime - aBirth;
  float life = age / aLife;
  bool dead = age < 0.0 || life >= 1.0;
  vAge = clamp(life, 0.0, 1.0);

  vec3 position = position + aVelocity * age;
  position.y -= 0.5 * uGravity * age * age;

  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewPosition;
  vec3 flight = (modelViewMatrix * vec4(aVelocity - vec3(0.0, uGravity * age, 0.0), 0.0)).xyz;
  float speed = length(flight.xy);
  vHeading = speed > 0.001 ? vec2(flight.x, -flight.y) / speed : vec2(1.0, 0.0);
  vStretch = 1.0 + 2.6 * smoothstep(1.5, 6.0, speed) * (1.0 - vAge);
  float size = dead ? 0.0 : aSize * max(0.0, 1.0 - vAge * 0.7);
  gl_PointSize = size * vStretch * (uPointScale / max(0.1, -viewPosition.z));
}
