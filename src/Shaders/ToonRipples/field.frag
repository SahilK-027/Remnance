uniform sampler2D uPrevious;
uniform sampler2D uMask;
uniform vec2 uTexel;
uniform vec2 uShift; // region follow, this frame's uv to the previous frame's
uniform float uAgeTexel; // age gained per texel of travel
uniform float uAgeDelta; // age gained this frame

varying vec2 vUv;

void main() {
  vec2 previousUv = vUv + uShift;
  float age = 1.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 offset = vec2(float(x), float(y));
      vec2 sampleUv = previousUv + offset * uTexel;
      if (sampleUv.x < 0.0 || sampleUv.x > 1.0 || sampleUv.y < 0.0 || sampleUv.y > 1.0) continue;
      float cost = (x == 0 && y == 0) ? 0.0 : max(length(offset) * uAgeTexel - uAgeDelta, 0.0);
      age = min(age, texture2D(uPrevious, sampleUv).r + cost);
    }
  }
  age = min(age + uAgeDelta, 1.0);

  float mask = smoothstep(0.15, 0.85, texture2D(uMask, vUv).r);
  age = mix(age, 0.0, mask);

  gl_FragColor = vec4(age, 0.0, 0.0, 1.0);
}
