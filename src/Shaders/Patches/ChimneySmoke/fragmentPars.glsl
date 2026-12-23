uniform float uSmokeTime;
uniform float uSmokeLean; // sideways drift at the top, share of the card's height
uniform float uSmokeStrength;
uniform float uSmokeAspect; // width over height
uniform vec3 uSmokeShade;

const int SMOKE_PUFFS = 9;

float smokeDensity(vec2 point) {
  float density = 0.0;
  for (int i = 0; i < SMOKE_PUFFS; i++) {
    float seed = float(i);
    float age = fract(uSmokeTime * 0.085 + seed / float(SMOKE_PUFFS));
    float sway = sin(seed * 2.4 + age * 2.6) * 0.11 * age;
    vec2 centre = vec2(uSmokeLean * age * age + sway, 0.03 + age * 0.86);
    float radius = mix(0.06, 0.21 + 0.05 * sin(seed * 5.1), age);
    vec2 offset = (point - centre) / radius;
    float puff = exp(-2.2 * dot(offset, offset));
    float fade = smoothstep(0.0, 0.06, age) * (1.0 - smoothstep(0.45, 1.0, age));
    density += puff * fade;
  }
  return density;
}
