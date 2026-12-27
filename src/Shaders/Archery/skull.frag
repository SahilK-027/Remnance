uniform sampler2D uMap;
uniform vec3 uColor;
uniform vec3 uCoreColor;

varying float vAge;
varying float vSeed;

void main() {
  vec2 point = gl_PointCoord - 0.5;
  float wobble = (vSeed - 0.5) * 0.7 + sin(vAge * 6.0 + vSeed * 30.0) * 0.12;
  float cosine = cos(wobble);
  float sine = sin(wobble);
  vec2 uv = vec2(point.x * cosine - point.y * sine, point.x * sine + point.y * cosine) + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;
  uv.y = 1.0 - uv.y;

  float shape = texture2D(uMap, uv).r;
  if (shape <= 0.02) discard;
  vec3 color = mix(uColor, uCoreColor, smoothstep(0.55, 1.0, shape));
  float fade = smoothstep(0.0, 0.15, vAge) * (1.0 - smoothstep(0.45, 1.0, vAge));
  float alpha = shape * fade;
  if (alpha <= 0.004) discard;
  gl_FragColor = vec4(color, alpha);

  #include <colorspace_fragment>
}
