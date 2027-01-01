attribute vec4 aDrift; // turn per second, rise, phase, place in the colours
attribute vec4 aGlint; // reach right and up on screen, phase, rate (-1 for a star of the pickup)
attribute float aOpacity;

varying vec4 vColor;

#include <common>
#include <fog_pars_vertex>

void main() {
  int slot = gl_InstanceID;
  vec4 spot = uSpots[slot];
  float take = uTakes[slot];
  float phase = phaseOf(slot);
  float time = uTime + phase;
  float gone = smoothstep(0.05, 1.0, take);
  float flash = pow(max(sin(time * aGlint.w + aGlint.z), 0.0), 8.0);
  float fade = 1.0 - smoothstep(0.55, 1.0, take);
  float turn = time * aDrift.x + gone * 3.2;
  vec3 place = position;
  place.y += sin(time * 0.7 + aDrift.z) * aDrift.y + 0.42 * gone;
  place.xz *= 1.0 - 0.45 * gone;

  if (aGlint.w < 0.0) {
    float age = clamp((take - 0.26 - 0.23 * position.y) / 0.34, 0.0, 1.0);
    turn = phase + age * 1.8;
    place = vec3(position.x, 0.0, position.z) * (0.13 + 0.12 * age);
    place.y = position.y * 0.42 + 0.3 * age;
    flash = sin(age * PI);
    fade = 1.0;
  }
  place.xz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * place.xz;

  int region = regionOf(slot);
  vec3 color = mix(palette(region, TIP), palette(region, PALE), 0.5 + 0.5 * sin(aDrift.w * PI2 - uTime * 0.6));
  color = mix(color, vec3(1.0), aGlint.w == 0.0 ? 0.12 : 0.55);
  vColor = vec4(color + 1.2 * flash, aOpacity * fade);

  vec4 mvPosition = viewMatrix * modelMatrix * vec4(spot.xyz + place * spot.w, 1.0);
  mvPosition.xy += aGlint.xy * flash * spot.w;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
