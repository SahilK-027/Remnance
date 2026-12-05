uniform float uBurn; // 0 solid, 1 gone
uniform vec3 uBurnHot;
uniform vec3 uBurnTheme;
uniform vec3 uBurnShape; // edge width, noise scale, glow
varying vec3 vBurnPosition;

float burnHash(vec3 point) {
  return fract(sin(dot(point, vec3(17.1, 31.7, 11.3))) * 43758.5453);
}

float burnNoise(vec3 point) {
  vec3 cell = floor(point);
  vec3 f = fract(point);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(burnHash(cell), burnHash(cell + vec3(1, 0, 0)), f.x), mix(burnHash(cell + vec3(0, 1, 0)), burnHash(cell + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(burnHash(cell + vec3(0, 0, 1)), burnHash(cell + vec3(1, 0, 1)), f.x), mix(burnHash(cell + vec3(0, 1, 1)), burnHash(cell + vec3(1, 1, 1)), f.x), f.y),
    f.z
  );
}
