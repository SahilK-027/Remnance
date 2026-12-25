attribute vec4 aSpot; // foot xyz, size
attribute vec3 aLook; // layer, seed, heat

uniform vec2 uLean; // how far a tip leans per m of flame
uniform vec3 uOrigin; // where this fire began, all its flames share one field of noise from here

const float CLOSER = 0.22; // m per m of card, its depth test sits nearer so the ground does not slice it

varying vec2 vUv;
varying vec3 vLook;
varying vec2 vField; // place across the view and up, the same for flames side by side

void main() {
  vUv = uv;
  vLook = aLook;
  float size = aSpot.w;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 cameraUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 near = normalize(cameraPosition - aSpot.xyz);
  bool isFlame = aLook.x > 0.5 && aLook.x < 3.5;
  vec3 point = aSpot.xyz + right * position.x * size * (isFlame && aLook.x < 2.5 ? 1.25 : 1.0);
  if (isFlame) {
    vec3 up = normalize(mix(vec3(0.0, 1.0, 0.0), cameraUp, 0.4));
    point += up * (uv.y - 0.1) * size;
    point.xz += uLean * uv.y * uv.y * size;
    point += near * (aLook.z > 1.0 ? 0.14 : 0.04);
  } else {
    point += cameraUp * position.y * size;
    point += near * size * (aLook.x < 0.5 ? 0.42 : 0.2);
  }

  vec3 away = point - uOrigin;
  float depth = dot(away.xz, normalize(near.xz + 0.0001));
  bool isAlone = aLook.z > 1.0 || aLook.x > 2.5;
  vField = isAlone
    ? vec2(position.x, uv.y) * 1.3 + aLook.y * 17.0
    : vec2(dot(away, right) + depth * 0.37, away.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.0);
  float closer = isAlone && isFlame ? 0.0 : size * CLOSER;
  vec4 pulled = projectionMatrix * viewMatrix * vec4(point + near * closer, 1.0);
  gl_Position.z = pulled.z / pulled.w * gl_Position.w;
}
