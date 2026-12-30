uniform sampler2D uBedMap; // height of the bed from the surface, 0 at a wall
uniform vec4 uBedArea; // xy = middle in world xz, z = side in m, w = depth the rings are normalised by
uniform vec4 uRingNoise; // x, y = noise uv per m, z, w = its speeds
uniform vec4 uRingShape; // frequency, inner edge, outer edge, how far noise bends a ring
uniform vec4 uRingFade; // depth where rings begin, depth where they end, thinnest and fullest noise
uniform vec3 uRingMix; // share of each noise, opacity
uniform vec3 uRingColor;

// Foam lines that run in to every wall, drawn the way the island lakes draw theirs.
float shoreRings(sampler2D noise, vec2 place, float time) {
  float depth = -texture2D(uBedMap, (place - uBedArea.xy) / uBedArea.z + 0.5).r / uBedArea.w;
  float near = smoothstep(uRingFade.y, 0.0, depth);
  float noiseA = texture2D(noise, place * uRingNoise.x + time * uRingNoise.z).r;
  float noiseB = texture2D(noise, place * uRingNoise.y - time * uRingNoise.w).g;
  float mixed = noiseA * uRingMix.x + noiseB * uRingMix.y;
  float turns = (depth + mixed * uRingShape.w + time) * uRingShape.x;
  float phase = fract(turns);
  float ring = smoothstep(0.0, uRingShape.y, phase) * smoothstep(uRingShape.z, uRingShape.y, phase);
  ring *= near * smoothstep(uRingFade.z, uRingFade.w, mixed) * smoothstep(0.0, uRingFade.x, depth);
  ring *= 1.0 - smoothstep(0.08, 0.3, fwidth(turns)); // far lines would break into dots
  return clamp(ring * uRingMix.z, 0.0, 1.0);
}
