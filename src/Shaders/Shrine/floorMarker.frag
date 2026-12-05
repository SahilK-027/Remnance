uniform float uTime;
uniform float uOpacity;
uniform vec3 uColor;
varying vec2 vUv;

float line(float distanceToLine, float halfWidth, float aa) {
  return 1.0 - smoothstep(halfWidth, halfWidth + aa, abs(distanceToLine));
}

void main() {
  vec2 point = (vUv - 0.5) * 2.0;
  float radius = length(point);
  if (radius > 1.0) discard;
  float aa = fwidth(radius) * 1.2;
  float angle = atan(point.y, point.x);
  float tau = 6.2831853;
  float rim = line(radius - 0.95, 0.008, aa);
  float halo = exp(-pow((radius - 0.95) * 14.0, 2.0)) * 0.35;
  float tickTurn = fract((angle + uTime * 0.18) * 16.0 / tau);
  float ticks = line(tickTurn - 0.5, 0.09, fwidth(tickTurn)) * step(0.8, radius) * step(radius, 0.88);
  float arcTurn = fract((angle - uTime * 0.35) * 4.0 / tau);
  float arcs = line(radius - 0.7, 0.01, aa) * step(0.18, arcTurn) * step(arcTurn, 0.82);
  float square = line(max(abs(point.x + point.y), abs(point.x - point.y)) * 0.7071 - 0.36, 0.008, aa);
  float pool = exp(-radius * radius * 5.0) * 0.32;
  float wave = fract(uTime * 0.4);
  float ripple = line(radius - wave * 0.95, 0.02, aa) * (1.0 - wave) * 0.5;
  float breathe = 0.88 + 0.12 * sin(uTime * 2.2);
  float alpha = (rim + halo + ticks * 0.8 + arcs * 0.6 + square * 0.7 + pool + ripple) * breathe * uOpacity;
  gl_FragColor = vec4(uColor * 1.6, alpha);
  #include <colorspace_fragment>
}
