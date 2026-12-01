uniform float uOpacity;
uniform float uTime;
uniform float uLight;
uniform vec3 uTint;
uniform vec3 uHazeColor;
uniform float uHazeMix;
uniform float uHorizonHaze;

varying vec2 vUv;
varying float vElevation;

vec3 bandColor(float position) {
  vec3 bands[7];
  bands[0] = vec3(0.95, 0.2, 0.2);
  bands[1] = vec3(0.95, 0.55, 0.15);
  bands[2] = vec3(0.95, 0.9, 0.2);
  bands[3] = vec3(0.3, 0.85, 0.3);
  bands[4] = vec3(0.2, 0.6, 0.95);
  bands[5] = vec3(0.4, 0.2, 0.7);
  bands[6] = vec3(0.6, 0.3, 0.9);
  float scaled = position * 6.0;
  int index = clamp(int(floor(scaled)), 0, 5);
  float blend = fract(scaled);
  return mix(bands[index], bands[index + 1], smoothstep(0.3, 0.7, blend));
}

void main() {
  vec3 rainbowColor = bandColor(1.0 - vUv.y);
  float edgeFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
  float arcFade = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
  float shimmer = sin(vUv.x * 8.0 + uTime * 0.5) * 0.08 + 0.92;
  float grain = sin(vUv.y * 20.0 + uTime * 0.3) * 0.15 + 0.85;
  float horizon = 1.0 - smoothstep(0.0, 0.25, vElevation);
  float haze = clamp(uHazeMix + uHorizonHaze * horizon, 0.0, 1.0);
  float alpha = uOpacity * uLight * edgeFade * arcFade * shimmer * grain;
  alpha *= 1.0 - 0.75 * horizon;
  vec3 gray = vec3(dot(rainbowColor, vec3(0.299, 0.587, 0.114)));
  vec3 color = mix(gray, rainbowColor, 0.85) * uTint;
  color = mix(color, uHazeColor, haze);
  gl_FragColor = vec4(color, alpha);
}
