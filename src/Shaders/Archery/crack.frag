uniform float uTime;
uniform float uRevealTime;
uniform float uFadeTime;
uniform float uDistanceScale;
uniform vec3 uNearCore;
uniform vec3 uNearMid;
uniform vec3 uNearEdge;
uniform vec3 uFarCore;
uniform vec3 uFarMid;
uniform vec3 uFarEdge;

varying float vRatio;
varying float vSide;
varying float vAlpha;
varying float vFadeMultiplier;
varying float vDistance;

void main() {
  float reveal = step(vRatio, clamp(uTime / uRevealTime, 0.0, 1.0));
  float fade = clamp((uTime - uRevealTime) / (uFadeTime * vFadeMultiplier), 0.0, 1.0);

  float edge = 1.0 - abs(vSide);
  float core = smoothstep(0.0, 0.25, edge);
  float glow = smoothstep(0.0, 0.85, edge);

  float heat = smoothstep(0.12, 0.45, clamp(vDistance / uDistanceScale, 0.0, 1.0));
  vec3 coreColor = mix(uNearCore, uFarCore, heat);
  vec3 midColor = mix(uNearMid, uFarMid, heat);
  vec3 edgeColor = mix(uNearEdge, uFarEdge, heat);
  vec3 color = mix(edgeColor, mix(midColor, coreColor, core), glow);

  float flicker = 1.0 - 0.18 * (1.0 - sin(uTime * 34.0 + vDistance * 21.0 + vRatio * 13.0));
  gl_FragColor = vec4(color, reveal * glow * (1.0 - fade * fade) * vAlpha * flicker);

  #include <colorspace_fragment>
}
