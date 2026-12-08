uniform float uGain;

varying vec3 vColor;
varying float vAlpha;

void main() {
  gl_FragColor = glowFog(vec4(vColor * uGain * vAlpha, 0.0));

  #include <colorspace_fragment>
}
