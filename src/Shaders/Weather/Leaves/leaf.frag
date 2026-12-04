#include <common>
#include <lights_pars_begin>
#include <fog_pars_fragment>

uniform float uOpacity;

varying vec3 vColor;
varying float vRotation;
varying float vAlpha;
varying float vSettled;

void main() {
  vec2 offset = gl_PointCoord - 0.5;
  float cosine = cos(vRotation);
  float sine = sin(vRotation);
  offset = vec2(cosine * offset.x - sine * offset.y, sine * offset.x + cosine * offset.y);
  float ellipse = (offset.x * offset.x) / 0.085 + (offset.y * offset.y) / 0.030;
  float blade = 1.0 - smoothstep(0.82, 1.0, ellipse);
  if (blade <= 0.001) discard;
  float rib = 1.0 - smoothstep(0.012, 0.030, abs(offset.y));
  vec3 color = mix(vColor, vColor * 0.68, rib * 0.55);
  color *= 0.86 + 0.14 * (1.0 - abs(offset.x) / 0.30);

  vec3 irradiance = ambientLightColor;
  #if NUM_DIR_LIGHTS > 0
    for (int i = 0; i < NUM_DIR_LIGHTS; i++) irradiance += directionalLights[i].color;
  #endif
  float luminance = dot(irradiance, vec3(0.2126, 0.7152, 0.0722));
  float intensity = mix(0.05, 1.0, smoothstep(0.25, 2.5, luminance));
  color *= normalize(irradiance + vec3(0.001)) * intensity * 0.75;

  gl_FragColor = vec4(color, blade * uOpacity * vAlpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
