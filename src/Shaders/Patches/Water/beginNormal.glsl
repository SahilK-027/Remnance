vec3 objectNormal = vec3(normal);

float detailFade = 1.0 - smoothstep(uDetailFadeStart, uDetailFadeEnd, length(position.xy));
vDetailFade = detailFade;
float detailHeight = 0.0;
if (detailFade > 0.001) {
  vec2 detailPosition = (modelMatrix * vec4(position, 1.0)).xz;
  vec2 warped = detailPosition + (texture2D(uPerlinNoise, detailPosition * 0.013).rg - 0.5) * 6.0;
  detailHeight = waterDetailHeight(warped) * detailFade;
  float offset = 0.4;
  float heightX = waterDetailHeight(warped + vec2(offset, 0.0)) * detailFade;
  float heightZ = waterDetailHeight(warped + vec2(0.0, offset)) * detailFade;
  objectNormal = normalize(vec3(-(heightX - detailHeight) / offset, (heightZ - detailHeight) / offset, 1.0));
}
