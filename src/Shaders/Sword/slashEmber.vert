attribute vec3 aVelocity;
attribute float aBirth;
attribute float aLife;
attribute float aSize; // metres from its middle to its edge

uniform float uTime;
uniform float uPointScale;
uniform float uUnit; // metres one unit of the pool's point size covers

varying float vAge;
varying float vShown; // fades out embers thinner than a screen pixel
varying vec2 vHeading; // on screen, y down
varying vec2 vStretch; // length over width of the ember and of its glow

const float DRAG = 3.16;
const float GLOW = 3.8; // its glow reaches this many times further

void main() {
  float age = uTime - aBirth;
  float life = age / aLife;
  vAge = clamp(life, 0.0, 1.0);
  float slowed = (1.0 - exp(-DRAG * age)) / DRAG;
  vec3 wander = sin(position.yzx * 5.1 + position.zxy * 3.7 + aBirth * 1.7) * 0.4 + vec3(0.0, 0.42, 0.0);
  vec3 place = position + aVelocity * slowed + wander * (age - slowed);
  vec3 speed = mix(wander, aVelocity, exp(-DRAG * age));
  vec4 view = modelViewMatrix * vec4(place, 1.0);
  gl_Position = projectionMatrix * view;
  vec2 heading = (modelViewMatrix * vec4(speed, 0.0)).xy;
  float moving = length(heading);
  vHeading = moving > 0.001 ? vec2(heading.x, -heading.y) / moving : vec2(1.0, 0.0);
  vStretch = 1.0 + moving / 30.0 * vec2(28.0, 6.0);
  float size = age < 0.0 || life >= 1.0 ? 0.0 : aSize * (1.0 - vAge * vAge);
  float reach = max(GLOW * vStretch.y, vStretch.x);
  float across = 2.0 * size / uUnit * (uPointScale / max(0.1, -view.z));
  vShown = min(1.0, across);
  gl_PointSize = across * reach;
}
