uniform vec3 uColor; // skin tint, linear
uniform vec3 uRim; // edge and highlight, linear
varying vec3 vNormal;
varying vec3 vWorld;
varying float vLife;

void main() {
  if (vLife > 0.78) discard;
  vec3 view = normalize(cameraPosition - vWorld);
  vec3 normal = normalize(vNormal);
  float facing = abs(dot(normal, view));
  float rim = pow(1.0 - facing, 2.5);
  vec3 halfway = normalize(normalize(vec3(0.3, 1.0, 0.2)) + view);
  float shine = pow(max(dot(normal, halfway), 0.0), 90.0);
  float film = 0.5 + 0.5 * sin(dot(vWorld, vec3(9.0, 23.0, 7.0)) + vLife * 6.0);
  vec3 color = uColor * (0.5 + 0.3 * film) + uRim * rim + vec3(shine);
  float alpha = clamp(0.18 + 0.7 * rim + shine, 0.0, 0.95);
  gl_FragColor = vec4(color, alpha);
  #include <colorspace_fragment>
}
