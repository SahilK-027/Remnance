uniform vec3 uColor; // linear
uniform float uStrength;
uniform float uTime;
varying float vLife;
varying float vPhase;

void main() {
  vec2 offset = gl_PointCoord - 0.5;
  offset.y = -offset.y;
  vec2 drift = vec2(vPhase * 17.0, vPhase * 31.0 - uTime * 0.15);
  float curl = surfaceFbm(offset * 3.0 + drift + vec2(vLife * 1.5, 0.0));
  vec2 bent = offset + (curl - 0.5) * 0.35;
  float column = 1.0 - smoothstep(0.1, 0.5, length(vec2(bent.x * 1.4, bent.y * 0.8)));
  float wisp = smoothstep(0.2, 0.65, surfaceFbm(bent * 4.0 + drift * 1.3));
  float fade = smoothstep(0.0, 0.2, vLife) * (1.0 - smoothstep(0.55, 1.0, vLife));
  float alpha = column * wisp * fade * uStrength;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(uColor, alpha);
  #include <colorspace_fragment>
}
