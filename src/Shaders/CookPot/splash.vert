uniform vec4 uBursts[5]; // x, z, time since landing (negative when idle), seed
uniform float uSurface; // broth height
attribute vec4 aDrop; // burst index, angle, throw, size
varying vec2 vUv;

void main() {
  vec4 burst = uBursts[int(aDrop.x)];
  float time = burst.z;
  float angle = aDrop.y + burst.w;
  float reach = 0.28 + aDrop.z * 0.55;
  float lift = 2.1 + fract(aDrop.z * 7.3) * 1.5;
  vec3 spot = vec3(burst.x, uSurface, burst.y);
  spot.xz += vec2(cos(angle), sin(angle)) * (0.1 + reach * time);
  spot.y += lift * time - 4.6 * time * time;
  vec4 view = modelViewMatrix * vec4(spot, 1.0);
  vec2 speed = (modelViewMatrix * vec4(cos(angle) * reach, lift - 9.2 * time, sin(angle) * reach, 0.0)).xy;
  float pace = length(speed);
  vec2 along = speed / max(pace, 0.001);
  float isShown = step(0.0, time) * step(uSurface - 0.02, spot.y);
  float size = aDrop.w * isShown * (1.0 - smoothstep(0.35, 0.8, time) * 0.5);
  vec2 corner = (uv - 0.5) * size * vec2(1.0 + pace * 0.42, 1.0);
  view.xy += along * corner.x + vec2(-along.y, along.x) * corner.y;
  vUv = uv;
  gl_Position = projectionMatrix * view;
}
