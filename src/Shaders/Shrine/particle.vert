uniform float uTime;
uniform float uRise;
uniform float uDrift;
uniform vec2 uSize;
attribute vec3 aSeed;
varying float vLife;
varying float vPhase;

void main() {
  float life = fract(uTime * 0.22 * aSeed.y + aSeed.x);
  vLife = life;
  vPhase = aSeed.x;
  vec3 point = position;
  #ifdef ARC
    point.y += 4.0 * life * (1.0 - life) * uRise;
  #else
    point.y += life * uRise;
  #endif
  float wobble = uTime * 1.6 + aSeed.x * 40.0;
  point.x += cos(aSeed.z) * life * uDrift + sin(wobble) * 0.06 * life;
  point.z += sin(aSeed.z) * life * uDrift + cos(wobble * 1.3) * 0.06 * life;
  vec4 view = modelViewMatrix * vec4(point, 1.0);
  #ifdef EMBER
    float size = (uSize.x + uSize.y * (1.0 - life)) * (0.6 + 0.8 * fract(aSeed.x * 7.3));
  #else
    float size = uSize.x + uSize.y * life;
  #endif
  gl_PointSize = size * (160.0 / -view.z);
  gl_Position = projectionMatrix * view;
}
