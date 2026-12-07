vec3 transformed;
{
  float age = uTime - aTiming.x;
  float t = age / aTiming.y;
  vDustUv = uv;
  vDustT = t;
  vDustSeed = aTiming.w;
  vDustKind = aShape.x;
  vDustColor = aColor;
  if (t < 0.0 || t > 1.0) {
    transformed = vec3(0.0, -1.0e5, 0.0);
  } else {
    vec3 p = aSpawn + aVel * (1.0 - exp(-uDrag * age)) / uDrag;
    p.y += 0.5 * uRise * age * age;
    float pop = 1.0 - pow(1.0 - min(t * 2.5, 1.0), 3.0);
    float s = aTiming.z * mix(aShape.y, 1.0, pop) * (1.0 + 0.2 * t);
    float a = aShape.w * t;
    vec2 q = position.xy * vec2(aShape.z, 1.0);
    q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
    vec3 cameraRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 cameraUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    transformed = p + (cameraRight * q.x + cameraUp * q.y) * s;
  }
}
