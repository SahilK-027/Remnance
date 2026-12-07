uniform vec3 uColor; // linear
uniform float uOpacity;
varying vec2 vUv;
varying float vFlicker;

void main() {
  float reach = max(1.0 - length(vUv - 0.5) * 2.0, 0.0);
  float alpha = reach * reach * uOpacity * vFlicker;
  if (alpha < 0.003) discard;
  gl_FragColor = vec4(uColor * alpha, 1.0);
}
