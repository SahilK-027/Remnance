#include <emissivemap_fragment>
if (uSparkle > 0.001) {
  vec3 sparklePoint = vec3(vTrailWorld.x, vTrailHeight, vTrailWorld.y);
  float sparkleDistance = length(cameraPosition - sparklePoint);
  float distanceFade = 1.0 - smoothstep(14.0, 28.0, sparkleDistance);
  if (distanceFade > 0.001) {
    float cellWidth = 0.24;
    vec2 cell = floor(vTrailWorld / cellWidth);
    vec2 cellRandom = fract(sin(vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)))) * 43758.5453);
    if (cellRandom.x < 0.10) {
      vec2 site = (cell + 0.25 + 0.5 * cellRandom) * cellWidth;
      float sizeRandom = fract(cellRandom.x * 61.7 + cellRandom.y * 43.3);
      float radius = mix(0.01, 0.022, sizeRandom);
      float glintDot = 1.0 - smoothstep(0.0, radius, length(vTrailWorld - site));
      vec3 viewDirection = (cameraPosition - sparklePoint) / max(sparkleDistance, 1e-3);
      float phase = cellRandom.y * 6.2831 + dot(viewDirection, vec3(5.3, 7.9, 6.1));
      float twinkle = smoothstep(0.35, 1.0, sin(phase) * 0.5 + 0.5);
      float sparklePressed = smoothstep(0.1, 0.8, clamp(trailAt(vTrailWorld), 0.0, 1.0));
      float hue = fract(sizeRandom * 7.31);
      vec3 glintColor = mix(vec3(1.0), hue < 0.5 ? vec3(0.85, 0.93, 1.0) : vec3(1.0, 0.96, 0.88), 0.5 * abs(hue - 0.5) * 2.0);
      totalEmissiveRadiance += glintColor * (glintDot * twinkle * distanceFade * uSparkle * (1.0 - sparklePressed));
    }
  }
}
