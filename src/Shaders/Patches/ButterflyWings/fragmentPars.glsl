uniform float uFade;
varying vec2 vWingUv;
varying vec3 vWingColor;
varying vec3 vMarkColor;
varying vec4 vPattern;

float circle(vec2 point, vec2 center, float radius, float softness) {
  return 1.0 - smoothstep(radius - softness, radius + softness, length(point - center));
}

float hash(vec2 point) {
  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);
}

vec3 wingPattern(vec2 point) {
  float kind = vPattern.x;
  float seedA = vPattern.y;
  float seedB = vPattern.z;
  float seedC = vPattern.w;
  vec3 color = vWingColor;
  float luminance = dot(vWingColor, vec3(0.299, 0.587, 0.114));
  vec3 mark = luminance > 0.5 ? vMarkColor * 0.25 : mix(vMarkColor, vec3(1.0), 0.7);

  if (kind < 0.5) {
    vec2 eye = vec2(0.62 + seedA * 0.1, 0.5 + seedB * 0.2 - 0.1);
    color = mix(color, mark, circle(point, eye, 0.22, 0.04));
    color = mix(color, vWingColor * 0.15, circle(point, eye, 0.13, 0.03));
    color = mix(color, vec3(0.95, 0.92, 0.85), circle(point, eye, 0.06, 0.02));
  } else if (kind < 1.5) {
    float veinAngle = atan(point.y - 0.5, point.x) * 3.0;
    float veins = pow(abs(sin(veinAngle * (3.0 + seedA * 2.0))), 8.0) * 0.55;
    color = mix(color, mark, veins);
    for (int index = 0; index < 5; index++) {
      vec2 center = vec2(
        0.3 + hash(vec2(float(index), seedA)) * 0.55,
        0.15 + hash(vec2(float(index), seedB)) * 0.7
      );
      float radius = 0.03 + hash(vec2(float(index), seedC)) * 0.04;
      color = mix(color, mark, circle(point, center, radius, 0.01));
    }
  } else if (kind < 2.5) {
    float edge = length(point - vec2(1.0, 0.5));
    float border = smoothstep(0.48, 0.38, edge) * (1.0 - smoothstep(0.38, 0.28, edge));
    color = mix(color, mark, border * 0.85);
    for (int spot = 0; spot < 4; spot++) {
      float angle = (float(spot) + 0.5) / 4.0 * 1.4 - 0.2;
      vec2 center = vec2(
        0.5 + cos(angle) * (0.35 + seedA * 0.08),
        0.5 + sin(angle) * (0.35 + seedB * 0.08)
      );
      color = mix(color, vec3(0.95, 0.92, 0.85), circle(point, center, 0.04 + seedC * 0.03, 0.015));
    }
  } else if (kind < 3.5) {
    float band = point.x * (1.5 + seedA) + point.y * (0.8 + seedB * 0.5);
    float bands = smoothstep(0.0, 0.06, abs(sin(band * PI * (2.0 + seedC * 2.0))));
    color = mix(color, mark, (1.0 - bands) * 0.75);
  } else {
    float shimmer = 0.5 + 0.5 * sin((point.x + point.y * 0.3) * 12.0 + seedA * 6.28);
    color = mix(color, mark, smoothstep(0.0, 1.0, point.x) * 0.4);
    color += pow(shimmer, 3.0) * 0.6 * vec3(0.15, 0.18, 0.25);
  }

  float body = 1.0 - smoothstep(0.0, 0.12, point.x);
  return mix(color, vWingColor * 0.2, body * 0.9);
}
