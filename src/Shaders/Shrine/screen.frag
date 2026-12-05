uniform float uTime;
uniform vec3 uColor;
uniform sampler2D uText; // white text drawn on the device
uniform float uTextOn;
varying vec2 vUv;

float textAt(vec2 uv) {
  return texture2D(uText, uv).a;
}

void main() {
  if (gl_FrontFacing) {
    gl_FragColor = vec4(uColor * 0.03, 1.0);
    #include <colorspace_fragment>
    return;
  }
  vec2 offset = vUv - 0.5;
  float radius = length(offset) * 2.0;
  float angle = atan(offset.y, offset.x);
  vec2 drift = vec2(uTime * 0.03, -uTime * 0.02);
  float mist = shrineFbm(vUv * 3.0 + drift + shrineFbm(vUv * 2.0 - drift) * 1.5);
  float depth = mix(0.35, 0.06, smoothstep(0.0, 1.0, radius));
  vec3 glass = uColor * (0.05 + depth * 0.5 + mist * 0.18);
  float rim = smoothstep(0.08, 0.0, abs(radius - 0.95)) * 0.9;
  float rimRunes = step(0.55, fract(angle * 36.0 / 6.2831853 + uTime * 0.04)) * smoothstep(0.03, 0.0, abs(radius - 0.86)) * 0.5;
  float sweep = smoothstep(0.12, 0.0, abs(fract(vUv.y * 0.5 - uTime * 0.08) - 0.5)) * 0.06;
  float sheen = smoothstep(0.35, 0.0, abs(offset.x + offset.y * 0.6 + 0.25)) * smoothstep(1.0, 0.4, radius) * 0.08;
  vec2 texel = vec2(1.0 / 512.0);
  float halo = 0.0;
  for (int i = 0; i < 8; i++) {
    float turn = float(i) * 0.785398;
    halo += textAt(vUv + vec2(cos(turn), sin(turn)) * texel * 5.0);
  }
  halo /= 8.0;
  float text = textAt(vUv) * uTextOn;
  halo *= uTextOn;
  float flicker = 0.96 + 0.04 * sin(uTime * 23.0);
  vec3 color = glass + uColor * (rim + rimRunes + sweep) + vec3(sheen);
  color += uColor * halo * 0.9;
  color = mix(color, mix(uColor, vec3(1.0), 0.75) * 1.6, text * flicker);
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
