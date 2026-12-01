varying vec3 vColor;
varying vec3 vNormal;

void main() {
  vec3 lightDirection = normalize(vec3(0.5, 1.0, 0.3));
  float diffuse = max(dot(vNormal, lightDirection), 0.3);
  gl_FragColor = vec4(vColor * diffuse, 0.8);
}
