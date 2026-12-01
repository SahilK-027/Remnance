// Based on "Auroras" by nimitz 2017 (https://www.shadertoy.com/view/XtGGRt)
uniform float uAuroraIntensity;
uniform mat2 uAuroraTimeRotation;

const mat2 AURORA_STEP_ROTATION = mat2(0.95534, 0.29552, -0.29552, 0.95534);
const float AURORA_LAYER_WEIGHTS[7] = float[7](0.0, 0.09326033, 0.11754943, 0.12459479, 0.12820513, 0.13033376, 0.13152063);

mat2 auroraRotation(float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return mat2(c, s, -s, c);
}

float auroraTriangle(float x) {
  return clamp(abs(fract(x) - 0.5), 0.01, 0.49);
}

vec2 auroraTriangle2(vec2 point) {
  return vec2(auroraTriangle(point.x) + auroraTriangle(point.y), auroraTriangle(point.y + auroraTriangle(point.x)));
}

float auroraNoise(vec2 point) {
  float falloff = 1.8;
  float warpFalloff = 2.5;
  float result = 0.0;
  point *= auroraRotation(point.x * 0.06);
  vec2 warpPoint = point;
  for (float i = 0.0; i < 2.0; i++) {
    vec2 warp = auroraTriangle2(warpPoint * 1.85) * 0.75;
    warp *= uAuroraTimeRotation;
    point -= warp / warpFalloff;
    warpPoint *= 1.3;
    warpFalloff *= 0.45;
    falloff *= 0.42;
    point *= 1.21 + (result - 1.0) * 0.02;
    result += auroraTriangle(point.x + auroraTriangle(point.y)) * falloff;
    point *= -AURORA_STEP_ROTATION;
  }
  return clamp(1.0 / pow(result * 29.0, 1.3), 0.0, 0.55);
}

float auroraHash(vec2 point) {
  return fract(sin(dot(point, vec2(12.9898, 4.1414))) * 43758.5453);
}

vec4 aurora(vec3 origin, vec3 direction) {
  vec4 color = vec4(0.0);
  vec4 average = vec4(0.0);
  for (float i = 0.0; i < 7.0; i++) {
    float jitter = 0.006 * auroraHash(gl_FragCoord.xy) * smoothstep(0.0, 15.0, i);
    float distance = ((0.8 + pow(i, 1.4) * 0.002) - origin.y) / (direction.y * 2.0 + 0.4) - jitter;
    vec3 layerPoint = origin + distance * direction;
    float density = auroraNoise(layerPoint.zx);
    vec4 layer = vec4(0.0, 0.0, 0.0, density);
    layer.rgb = (sin(1.0 - vec3(2.5, -0.5 + sin(uTime * 0.125) * 0.3, 1.1 + sin(uTime * 0.125) * 0.3) + i * 0.043) * 0.5 + 0.5) * density;
    average = mix(average, layer, 0.5);
    color += average * AURORA_LAYER_WEIGHTS[int(i)];
  }
  color *= clamp(direction.y * 15.0 + 0.4, 0.0, 1.0);
  return color * 1.8 * uAuroraIntensity;
}
