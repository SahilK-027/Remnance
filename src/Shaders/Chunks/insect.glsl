vec3 rotateWing(vec3 point, float angle, float hingeHeight) {
  float c = cos(angle);
  float s = sin(angle);
  float y = point.y - hingeHeight;
  return vec3(point.x * c - y * s, point.x * s + y * c + hingeHeight, point.z);
}

vec3 rotateYaw(vec3 point, float yaw) {
  float c = cos(yaw);
  float s = sin(yaw);
  return vec3(point.x * c + point.z * s, point.y, -point.x * s + point.z * c);
}

vec2 fleeDirection(vec2 center, vec2 player, float phase) {
  vec2 away = center - player;
  float distance = length(away);
  vec2 direction = distance > 0.001 ? away / distance : vec2(cos(phase), sin(phase));
  float bias = sin(phase * 3.7) * 0.4;
  float c = cos(bias);
  float s = sin(bias);
  return vec2(direction.x * c - direction.y * s, direction.x * s + direction.y * c);
}
