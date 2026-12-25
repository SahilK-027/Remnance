#include ./path.glsl;

void main() {
  vec4 low = pathTexel(0);
  vec4 high = pathTexel(1);
  vec4 normal = pathTexel(2);
  vec4 more = pathTexel(3);
  vAcross = aAcross;
  vTrace = vec4(low.w, high.w, normal.w, more.x);
  vAhead = more.y;
  float bow = sin(aAcross * PI) * smoothstep(0.0, 0.25, high.w) * 0.055; // bent, so it never looks like a flat plane
  vec4 view = modelViewMatrix * vec4(mix(low.xyz, high.xyz, aAcross) + normal.xyz * bow, 1.0);
  vNormal = normalMatrix * normal.xyz;
  vView = view.xyz;
  gl_Position = projectionMatrix * view;
}
