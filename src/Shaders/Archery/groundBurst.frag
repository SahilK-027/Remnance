uniform float uProgress;
uniform float uSeed;
uniform vec3 uBody;
uniform vec3 uHot;
uniform vec3 uCore;

varying vec2 vUv;

void main() {
  vec2 point = (vUv - 0.5) * 2.0;
  float radius = length(point);
  float angle = atan(point.y, point.x);
  float progress = uProgress;

  float spike = 0.5
    + 0.22 * sin(angle * 7.0 + uSeed * 6.2831)
    + 0.16 * sin(angle * 11.0 - uSeed * 12.0)
    + 0.10 * sin(angle * 17.0 + uSeed * 23.0);
  float grow = 1.0 - (1.0 - progress) * (1.0 - progress);
  float edge = spike * (0.25 + 0.75 * grow);
  if (radius > edge) discard;

  float inner = radius / max(edge, 0.001);
  float burn = smoothstep(progress * 1.3 - 0.25, progress * 1.3, inner);
  vec3 color = mix(uCore, uHot, smoothstep(0.1, 0.55, inner));
  color = mix(color, uBody, smoothstep(0.55, 1.0, inner));

  float alpha = burn * (1.0 - progress * progress) * smoothstep(1.0, 0.75, inner);
  if (alpha <= 0.004) discard;
  gl_FragColor = vec4(color * 0.7, alpha);

  #include <colorspace_fragment>
}
