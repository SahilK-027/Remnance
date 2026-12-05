uniform float uTime;
uniform float uScale;

attribute vec4 aMote; // x, z, phase, speed
attribute vec2 aSpark; // size, twinkle phase

varying float vAlpha;
varying float vTwinkle;
varying float vRise;

void main() {
  float life = fract(aMote.z + uTime * aMote.w * 0.05);
  vec3 local = vec3(
    aMote.x + sin(uTime * 0.4 + aMote.z * 12.0) * 0.5,
    0.25 + life * 4.2,
    aMote.y + cos(uTime * 0.33 + aMote.z * 9.0) * 0.5
  );
  vAlpha = sin(life * 3.14159);
  vTwinkle = 0.55 + 0.45 * sin(uTime * 3.0 + aSpark.y);
  vRise = life;
  vec4 mvPosition = modelViewMatrix * vec4(local, 1.0);
  gl_PointSize = clamp(aSpark.x * uScale / max(-mvPosition.z, 0.5), 1.5, 7.0);
  gl_Position = projectionMatrix * mvPosition;
}
