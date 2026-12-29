varying vec3 vColor;
varying float vAlpha;
varying float vPuff; // 0 a small drop or spark, 1 a large puff of smoke
varying float vLife;
varying float vSeed;

#include ../Chunks/planeNoise.glsl;
#include ../Chunks/paint.glsl;

void main() {
  if (vAlpha <= 0.001) discard;
  vec2 point = gl_PointCoord - 0.5;
  float centreDistance = length(point);
  float drop = smoothstep(0.5, 0.12, centreDistance);
  float shape = drop;
  vec3 color = vColor;
  if (vPuff > 0.0) {
    vec2 space = point * 4.0 + vSeed * 37.0;
    float billow = planeNoise(space + vLife * 0.8) * 0.65 + planeNoise(space * 2.3 - vLife) * 0.35;
    float body = smoothstep(0.5, 0.0, centreDistance);
    float puff = body * smoothstep(vLife * 0.7 - 0.1, vLife * 0.7 + 0.45, billow + body * 0.35);
    shape = mix(drop, puff, vPuff);
    color = mix(color, paintColor(color * (0.75 + 0.6 * billow)), vPuff);
  }
  float alpha = vAlpha * shape;
  if (alpha <= 0.001) discard;
  gl_FragColor = vec4(color, alpha);

  #include <colorspace_fragment>
}
