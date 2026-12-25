#include ./path.glsl;

void main() {
  vec4 low = pathTexel(0);
  vec4 high = pathTexel(1);
  vec4 normal = pathTexel(2);
  vec4 more = pathTexel(3);
  vAcross = aAcross;
  vTrace = vec4(low.w, high.w, normal.w, more.x);
  vAhead = more.y;
  vec3 place = mix(low.xyz, high.xyz, aAcross * 1.45 - 0.15); // wider than the slash on both sides
  place.y += high.w * 0.42;
  vec4 view = modelViewMatrix * vec4(place, 1.0);
  vNormal = normalMatrix * normal.xyz;
  vView = view.xyz;
  gl_Position = projectionMatrix * view;
}
