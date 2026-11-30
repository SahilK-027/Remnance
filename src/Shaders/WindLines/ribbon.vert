attribute float ratio; // 0 tail end, 1 head end
attribute float side; // -0.5 or 0.5
attribute vec3 aTangent;
uniform float uThickness;
uniform float uProgress;
uniform float uTail;
uniform float uTwist; // twists along the path
uniform float uPhase;
uniform float uTime;

varying float vAlpha;
varying float vSide;
varying float vRatio;

#include <common>
#include <fog_pars_vertex>

void main() {
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vec3 tangent = normalize(aTangent);
  vec3 toCamera = normalize(cameraPosition - worldPosition.xyz);
  vec3 across = cross(tangent, toCamera);
  float acrossLength = length(across);
  across = acrossLength > 1e-4 ? across / acrossLength : vec3(0.0, 1.0, 0.0);

  float head = uProgress * (1.0 + uTail);
  float tail = head - uTail;
  float window = smoothstep(tail, tail + uTail * 0.55, ratio)
               * (1.0 - smoothstep(head - uTail * 0.1, head, ratio));
  float ends = smoothstep(0.0, 0.05, ratio) * (1.0 - smoothstep(0.95, 1.0, ratio));

  float twist = sin(ratio * uTwist + uPhase + uTime * 1.3);
  float face = 0.55 + 0.45 * abs(twist);
  float width = uThickness * face * window * ends;
  worldPosition.xyz += across * side * 2.0 * width;

  vAlpha = window * ends * face;
  vSide = side * 2.0;
  vRatio = ratio;

  vec4 mvPosition = viewMatrix * worldPosition;
  gl_Position = projectionMatrix * mvPosition;

  #include <fog_vertex>
}
