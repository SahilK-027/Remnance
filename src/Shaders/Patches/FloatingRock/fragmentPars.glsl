varying vec3 vRockWorldPos;
varying vec3 vRockWorldNormal;
uniform vec3 uPaintColor1;
uniform vec3 uPaintColor2;
uniform vec3 uRockColor1;
uniform vec3 uRockColor2;
uniform sampler2D uCliffColorMap;
uniform sampler2D uCliffAoMap;
uniform float uCliffTiling;
uniform float uCliffColorStrength;
uniform float uCliffAoStrength;

vec3 rockTriplanarSample(sampler2D map, vec3 position, vec3 n, float scale) {
  vec3 weights = pow(abs(n), vec3(4.0));
  weights /= max(weights.x + weights.y + weights.z, 1e-4);
  return texture2D(map, position.zy * scale).rgb * weights.x
       + texture2D(map, position.xz * scale).rgb * weights.y
       + texture2D(map, position.xy * scale).rgb * weights.z;
}
