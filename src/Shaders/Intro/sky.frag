precision highp float;

uniform vec2 uResolution;
uniform float uTime;
uniform float uIsMist;
uniform vec3 uTop;
uniform vec3 uBottom;
uniform vec3 uFog;
uniform vec3 uGlow;
uniform vec2 uGlowAt;
uniform float uGlowStrength;
uniform float uShafts;
uniform float uFogAmount;
uniform float uVeil;
uniform float uSun;
uniform float uCreep;

float hash(vec2 point) {
  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 point) {
  vec2 cell = floor(point);
  vec2 inside = fract(point);
  inside = inside * inside * (3.0 - 2.0 * inside);
  return mix(
    mix(hash(cell), hash(cell + vec2(1.0, 0.0)), inside.x),
    mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), inside.x),
    inside.y
  );
}

float fbm(vec2 point) {
  float sum = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += amplitude * noise(point);
    point = point * 2.03 + 17.1;
    amplitude *= 0.5;
  }
  return sum;
}

vec4 mist(vec2 uv, vec2 point, float aspect, float band, float fogNoise, float veilNoise) {
  float alpha = uFogAmount * 0.5 * band * smoothstep(0.35, 0.85, fogNoise)
    + uVeil * 0.55 * smoothstep(0.45, 0.8, veilNoise + uVeil * 0.15);
  alpha = clamp(alpha, 0.0, 0.85);
  vec3 color = uFog * alpha;
  if (uCreep > 0.0) {
    vec2 centred = (uv - 0.5) * vec2(aspect, 1.0);
    float radius = length(centred);
    vec2 field = centred * 2.6;
    float warp = fbm(field + 1.6 * vec2(
      fbm(field * 1.7 + vec2(uTime * 0.06, -uTime * 0.03)),
      fbm(field * 1.7 - 3.1 + vec2(-uTime * 0.04, uTime * 0.05))
    ));
    float ragged = radius + (warp - 0.5) * 0.55;
    float front = mix(1.25, -0.5, uCreep);
    float body = smoothstep(front, front + 0.16, ragged);
    body += 0.35 * smoothstep(front - 0.2, front, ragged) * smoothstep(0.55, 0.75, warp);
    float creepAlpha = clamp(body * (0.8 + 0.2 * warp), 0.0, 0.94);
    vec3 creepColor = mix(uFog, vec3(1.0), 0.35) * (0.92 + 0.1 * warp);
    color = creepColor * creepAlpha + color * (1.0 - creepAlpha);
    alpha = creepAlpha + alpha * (1.0 - creepAlpha);
  }
  return vec4(color, alpha);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float aspect = uResolution.x / uResolution.y;
  vec2 point = vec2(uv.x * aspect, uv.y);
  vec2 glowPoint = vec2(uGlowAt.x * aspect, uGlowAt.y);
  float fogNoise = fbm(vec2(point.x * 1.4 - uTime * 0.025, point.y * 3.5 + uTime * 0.01));
  float band = smoothstep(0.75, 0.05, uv.y);
  float veilNoise = fbm(point * 2.6 - vec2(uTime * 0.02, uTime * 0.035));
  if (uIsMist > 0.5) {
    gl_FragColor = mist(uv, point, aspect, band, fogNoise, veilNoise);
    return;
  }
  vec3 color = mix(uBottom, uTop, smoothstep(0.0, 1.0, uv.y));
  color *= 0.9 + 0.2 * fbm(point * 1.8 + 3.0);
  float distance = length(point - glowPoint);
  float halo = exp(-distance * 7.0) * 0.45 + exp(-distance * 2.4) * 0.14;
  float disc = smoothstep(0.05, 0.042, distance) * uSun;
  color += uGlow * uGlowStrength * (halo + (1.0 - uSun) * exp(-distance * 3.0) * 0.5);
  color = mix(color, mix(uGlow, vec3(1.0), 0.55), disc * 0.85);
  vec2 away = point - glowPoint;
  float angle = atan(away.x, -away.y);
  float beams = 0.5 + 0.5 * sin(angle * 7.0 + fbm(vec2(angle * 2.5, uTime * 0.03)) * 5.0);
  beams = smoothstep(0.6, 1.0, beams) * smoothstep(1.2, 0.1, distance) * smoothstep(0.0, -0.2, away.y) * (0.55 + 0.45 * fogNoise);
  color += uGlow * uShafts * beams * 0.55;
  color = mix(color, uFog, uFogAmount * band * (0.45 + 0.55 * fogNoise));
  color = mix(color, uFog * 0.62, uVeil * smoothstep(0.4, 0.8, veilNoise + uVeil * 0.2));
  float paper = fbm(gl_FragCoord.xy * 0.35) - 0.5;
  color += paper * 0.035 + (hash(gl_FragCoord.xy + uTime) - 0.5) * 0.025;
  color *= 1.0 - 0.38 * pow(length(uv - 0.5) * 1.35, 2.2);
  gl_FragColor = vec4(color, 1.0);
}
