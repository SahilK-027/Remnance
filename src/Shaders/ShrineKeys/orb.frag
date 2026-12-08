uniform float uTime;

varying vec3 vNormal;
varying vec3 vView;
varying vec3 vLocal;
varying vec3 vColor;
varying float vTake;
varying float vPhase;

void main() {
  vec3 normal = normalize(vNormal);
  vec3 view = normalize(vView);
  float rim = pow(1.0 - abs(dot(normal, view)), 2.4);
  float time = uTime + vPhase;
  vec3 swirlPoint = normalize(vLocal) * 2.0;
  float swirl = sin(swirlPoint.x * 3.0 + time * 0.9) * sin(swirlPoint.y * 3.4 - time * 0.7) * sin(swirlPoint.z * 3.1 + time * 0.6);
  swirl = 0.5 + 0.5 * swirl;
  float glint = pow(max(dot(normal, normalize(vec3(-0.45, 0.8, 0.45))), 0.0), 40.0);
  float backGlint = pow(max(dot(normal, normalize(vec3(0.6, -0.5, 0.4))), 0.0), 60.0) * 0.4;
  vec3 hot = vec3(0.85, 0.97, 1.0);
  vec3 color = vColor * (0.25 + swirl * 0.55) + hot * (rim * 0.85 + glint * 1.2 + backGlint);
  float alpha = (0.1 + swirl * 0.12 + rim * 0.7 + glint * 0.6 + backGlint * 0.4) * (1.0 - vTake);
  gl_FragColor = glowFog(vec4(color * clamp(alpha, 0.0, 1.0), 0.0));

  #include <colorspace_fragment>
}
