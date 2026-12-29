uniform vec3 uColor;
uniform float uTime;

varying float vAge;
varying float vSeed;

#include ../Chunks/planeNoise.glsl;

void main() {
  vec2 point = (gl_PointCoord - 0.5) * 2.0;
  float radius = length(point);
  if (radius > 1.0) discard;
  float angle = atan(point.y, point.x);

  float arcs = 0.0;
  for (int i = 0; i < 3; i++) {
    float spoke = float(i);
    float spokeAngle = vSeed * 6.2831 + spoke * 2.0944
      + (planeNoise(vec2(uTime * 9.0 + spoke * 5.0, vSeed * 17.0)) - 0.5) * 2.4;
    float kink = (planeNoise(vec2(radius * 6.0 + spoke * 9.0, uTime * 12.0 + vSeed * 7.0)) - 0.5) * 0.5;
    float offset = abs(sin(angle - spokeAngle + kink)) * radius;
    arcs = max(arcs, max(0.0, 1.0 - offset * 10.0) * smoothstep(1.0, 0.1, radius));
  }
  float core = max(0.0, 1.0 - radius * 4.0);
  float alpha = (arcs + core * core) * (1.0 - vAge);
  if (alpha <= 0.004) discard;
  gl_FragColor = vec4(mix(uColor, vec3(1.0), core + arcs * 0.4), alpha);

  #include <colorspace_fragment>
}
