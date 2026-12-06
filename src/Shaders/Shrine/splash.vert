uniform float uTime;
attribute float aSeed;
varying float vHeight;
varying vec3 vNormal;
varying vec3 vView;

void main() {
  vec3 point = position;
  float time = uTime + aSeed * 10.0;
  float angle = atan(point.z, point.x);
  float reach = length(point.xz);
  float prong = smoothstep(0.5, 0.75, reach);
  float spin = time * 0.15;
  point.xz = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * point.xz;
  float breath = 0.9 + 0.1 * sin(time * 2.6 + angle * 3.0);
  point.y *= breath + prong * 0.08 * sin(time * 3.4 + angle * 5.0);
  point.xz *= 1.0 + 0.03 * sin(time * 3.0 + angle * 4.0 + point.y * 6.0) + prong * 0.03 * sin(time * 4.1 + angle * 7.0);
  vHeight = point.y;
  vec4 view = modelViewMatrix * instanceMatrix * vec4(point, 1.0);
  vNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
  vView = -view.xyz;
  gl_Position = projectionMatrix * view;
}
