uniform vec3 uHot;
uniform vec3 uWarm;
uniform vec3 uDeep;
varying float vHeight;
varying vec3 vNormal;
varying vec3 vView;

void main() {
  float facing = abs(dot(normalize(vNormal), normalize(vView)));
  float rim = 1.0 - smoothstep(0.1, 0.45, facing);
  vec3 color = mix(uDeep, uWarm, smoothstep(0.0, 0.3, vHeight));
  color = mix(color, uHot, max(smoothstep(0.55, 1.0, vHeight), rim) * 0.6);
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
