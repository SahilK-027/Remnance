varying vec2 vDropUv;
varying vec4 vDropShape;
varying vec3 vDropColor;

float dropHash(vec2 p) {
  return fract(sin(dot(p, vec2(41.3, 289.1))) * 15731.7);
}
