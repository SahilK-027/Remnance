uniform float uProgress;
uniform float uScale;
uniform float uSeed;

varying float vNoise;
varying vec3 vNormal;
varying vec3 vViewDirection;

float fireHash(vec3 point) {
  return fract(sin(dot(point, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}

float fireNoise(vec3 point) {
  vec3 cell = floor(point);
  vec3 local = fract(point);
  local = local * local * (3.0 - 2.0 * local);
  return mix(
    mix(mix(fireHash(cell), fireHash(cell + vec3(1, 0, 0)), local.x),
        mix(fireHash(cell + vec3(0, 1, 0)), fireHash(cell + vec3(1, 1, 0)), local.x), local.y),
    mix(mix(fireHash(cell + vec3(0, 0, 1)), fireHash(cell + vec3(1, 0, 1)), local.x),
        mix(fireHash(cell + vec3(0, 1, 1)), fireHash(cell + vec3(1, 1, 1)), local.x), local.y),
    local.z
  );
}

float fireFbm(vec3 point) {
  return fireNoise(point) * 0.55 + fireNoise(point * 2.3) * 0.3 + fireNoise(point * 5.1) * 0.15;
}

void main() {
  vec3 direction = normalize(position);
  float noise = fireFbm(direction * 2.6 + uSeed * 19.0 + uProgress * 0.7);
  vNoise = noise;

  vec3 lobed = direction * uScale * (0.55 + 0.9 * noise);
  lobed.y *= 1.2;
  lobed.y += uScale * 0.25 * uProgress;

  vNormal = normalize(normalMatrix * normal);
  vec4 viewPosition = modelViewMatrix * vec4(lobed, 1.0);
  vViewDirection = normalize(-viewPosition.xyz);
  gl_Position = projectionMatrix * viewPosition;
}
