varying vec3 vDissolvePosition;
flat varying float vDissolveInstance;
uniform float uDissolveOn;
uniform float uDissolveCut; // world y below which the body is gone
uniform float uDissolveFlash;
uniform float uDissolveInstance; // instance being cut, below 0 cuts every instance
uniform vec3 uDissolveEdge;
uniform vec4 uDissolveShape; // noise scale, ragged, edge width, edge glow

float dissolveHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float dissolveNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(dissolveHash(i), dissolveHash(i + vec3(1, 0, 0)), f.x), mix(dissolveHash(i + vec3(0, 1, 0)), dissolveHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(dissolveHash(i + vec3(0, 0, 1)), dissolveHash(i + vec3(1, 0, 1)), f.x), mix(dissolveHash(i + vec3(0, 1, 1)), dissolveHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z
  );
}
