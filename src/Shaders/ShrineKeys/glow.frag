varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;

void main() {
  float distance = length(vUv - 0.5) * 2.0;
  float falloff = distance < 0.25
    ? mix(1.0, 0.45, distance / 0.25)
    : distance < 0.6
      ? mix(0.45, 0.1, (distance - 0.25) / 0.35)
      : mix(0.1, 0.0, clamp((distance - 0.6) / 0.4, 0.0, 1.0));
  gl_FragColor = glowFog(vec4(vColor * falloff * vAlpha, 0.0));

  #include <colorspace_fragment>
}
