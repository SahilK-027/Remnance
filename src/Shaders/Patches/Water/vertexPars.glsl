varying vec2 vHeightUv;
varying vec3 vWorldPosition;
varying float vDetailFade;
varying vec4 vReflectionCoord;

uniform mat4 uReflectionMatrix; // world to mirror uv
uniform vec2 uHeightCentre; // world xz, 0 for the island
uniform vec2 uHeightUv; // xz from the centre × x + y = height texture uv
uniform sampler2D uPerlinNoise;
uniform float uWaterTime;
uniform float uDetailAmplitude;
uniform float uDetailScale;
uniform float uDetailSpeed;
uniform float uDetailFadeStart;
uniform float uDetailFadeEnd;

// Rotated octave lattices stay aperiodic; axis aligned ones line crests up in rows.
float waterDetailHeight(vec2 position) {
  vec2 uvA = mat2(0.939, -0.343, 0.343, 0.939) * position * uDetailScale + uWaterTime * uDetailSpeed * vec2(1.0, 0.62);
  vec2 uvB = mat2(0.796, 0.605, -0.605, 0.796) * position * uDetailScale * 2.17 - uWaterTime * uDetailSpeed * vec2(0.71, 1.0);
  float noise = texture2D(uPerlinNoise, uvA).r * 0.65 + texture2D(uPerlinNoise, uvB).r * 0.35;
  return (noise - 0.5) * 2.0 * uDetailAmplitude;
}
