uniform vec3 uColor;
uniform float uOpacity;
uniform float uTime;

varying float vAlong; // 0 feathers, 1 tip
varying float vSide;
varying float vStrand;

void main() {
  float gust = fract(uTime * 0.55 + vStrand * 0.37) * 1.9;
  float behind = gust - (1.0 - vAlong);
  float streak = smoothstep(0.0, 0.18, behind) * (1.0 - smoothstep(0.3, 0.9, behind));
  float ends = smoothstep(0.0, 0.2, vAlong) * (1.0 - smoothstep(0.85, 1.0, vAlong));
  float soft = 1.0 - vSide * vSide;
  float alpha = streak * ends * soft * soft * uOpacity * 0.75;
  if (alpha <= 0.004) discard;
  gl_FragColor = vec4(uColor, alpha);

  #include <colorspace_fragment>
}
