uniform float uPulse; // pulse clock, rad
uniform float uElapsed; // s
uniform float uRiseHeight;
uniform float uSize;
uniform float uScale; // half the drawing buffer height, px

attribute vec4 aEmber; // x, z, rise speed, start phase
attribute vec2 aFlicker; // sway phase, twinkle rate

varying float vBright;

void main() {
  float phase = fract(aEmber.w + uElapsed * aEmber.z / uRiseHeight);
  vec3 local = vec3(
    aEmber.x + sin(uPulse + aFlicker.x) * 0.08,
    phase * uRiseHeight,
    aEmber.y + cos(uPulse * 0.8 + aFlicker.x) * 0.08
  );
  float envelope = min(1.0, phase / 0.15) * min(1.0, (1.0 - phase) / 0.35);
  float twinkle = 0.7 + 0.3 * sin(uPulse * aFlicker.y + aFlicker.x * 7.0);
  vBright = envelope * twinkle;
  vec4 mvPosition = modelViewMatrix * vec4(local, 1.0);
  gl_PointSize = uSize * uScale / -mvPosition.z;
  gl_Position = projectionMatrix * mvPosition;
}
