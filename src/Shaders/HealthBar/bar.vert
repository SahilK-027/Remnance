attribute vec3 aAnchor;
attribute vec4 aBar; // share, trail, flash, opacity
attribute float aMark; // 0 none, 1 hunting, 2 nearest, 3 locked
uniform vec2 uQuad;
uniform float uPad;
uniform vec2 uGrow; // distance it starts to grow at, most
uniform float uWithin;
uniform float uShake;
varying vec2 vPoint;
varying vec4 vBar;
varying float vMark;

void main() {
  vec4 view = viewMatrix * vec4(aAnchor, 1.0);
  float depth = -view.z;
  float grow = clamp(depth / uGrow.x, 1.0, uGrow.y);
  vPoint = vec2(position.x * uQuad.x, (position.y + 0.5) * uQuad.y - uPad);
  vBar = aBar;
  vBar.w *= 1.0 - smoothstep(uWithin * 0.85, uWithin, depth);
  vMark = aMark;
  float shake = sin(aBar.z * 25.0) * aBar.z * uShake;
  view.xy += (vPoint + vec2(shake, 0.0)) * grow;
  gl_Position = projectionMatrix * view;
}
