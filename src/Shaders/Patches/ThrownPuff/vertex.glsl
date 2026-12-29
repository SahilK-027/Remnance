vec3 transformed = vec3(0.0, -1.0e5, 0.0);
{
  float time = uTime - aStart.w;
  float age = time / aMotion.w;
  vPuffAge = age;
  vPuffTint = aTint;
  vPuffUv = vec2((uv.x + aShape.w) * 0.25, uv.y);
  if (age >= 0.0 && age < 1.0) {
    float slow = exp(-aForce.y * time);
    float pull = aForce.x / aForce.y;
    vec3 centre = aStart.xyz + aMotion.xyz * (1.0 - slow) / aForce.y;
    centre.y += pull * ((1.0 - slow) / aForce.y - time);
    float speedY = (aMotion.y + pull) * slow - pull;
    float size = aShape.x * (0.55 + 0.45 * min(1.0, age * 9.0)) * (1.0 + aForce.w * age);
    float tall = 1.0 + aForce.z * min(1.0, abs(speedY) / 3.0);
    float angle = aShape.y + aShape.z * time;
    vec2 corner = mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * position.xy;
    corner *= vec2(size / sqrt(tall), size * tall);
    vec3 cameraRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 cameraUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    transformed = centre + cameraRight * corner.x + cameraUp * corner.y;
  }
}
