uniform float uProgress; // 0 to 1 across the gather
uniform float uTime; // s since the gather began
uniform float uSize;
uniform float uScale; // half the drawing buffer height, px

attribute vec4 aOrbit; // start angle, start radius, swirl, start height
attribute vec4 aRise; // rise, delay, size scale, twinkle phase
attribute vec2 aTwinkle; // rad/s, 1 for a hot core mote

varying float vTwinkle;
varying float vAlive;
varying float vCore;

void main() {
  float life = clamp((uProgress - aRise.y) / (1.0 - aRise.y), 0.0, 1.0);
  float eased = life * life * (3.0 - 2.0 * life);
  float radius = aOrbit.y * (1.0 - 0.85 * eased);
  float angle = aOrbit.x + aOrbit.z * eased;
  float bob = sin(aRise.w + uTime * aTwinkle.x * 0.5) * 0.03;
  vec3 local = vec3(cos(angle) * radius, aOrbit.w + aRise.x * eased + bob, sin(angle) * radius);
  vAlive = step(0.0001, life) * (1.0 - step(0.9999, life));
  vCore = aTwinkle.y;
  vTwinkle = 0.85 + 0.15 * sin(aRise.w + uTime * aTwinkle.x);
  float grow = aRise.z * min(1.0, life / 0.08) * (1.0 - 0.9 * eased * eased * eased);
  vec4 mvPosition = modelViewMatrix * vec4(local, 1.0);
  gl_PointSize = uSize * grow * uScale / -mvPosition.z;
  gl_Position = projectionMatrix * mvPosition;
}
