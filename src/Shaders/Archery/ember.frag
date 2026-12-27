varying float vAge;
varying vec2 vHeading;
varying float vStretch;

uniform vec3 uHot;
uniform vec3 uMid;
uniform vec3 uCool;

void main() {
  vec2 point = gl_PointCoord - 0.5;
  vec2 turned = vec2(dot(point, vHeading), dot(point, vec2(-vHeading.y, vHeading.x)) * vStretch * vStretch);
  float radius = length(turned);
  if (radius > 0.5) discard;
  float heat = 1.0 - vAge * 0.8;
  float core = max(0.0, 1.0 - radius * 5.0) * heat;
  float glow = max(0.0, 1.0 - radius * 2.2);
  vec3 color = mix(uCool, mix(uMid, uHot, core), glow);
  float alpha = (core + glow * 0.45) * max(0.0, 1.0 - vAge * vAge);
  if (alpha <= 0.003) discard;
  gl_FragColor = vec4(color * 0.8, alpha);

  #include <colorspace_fragment>
}
