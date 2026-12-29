vec3 transformed = vec3(0.0);
{
  const float GRAVITY = 9.8;
  float time = uTime - aStart.w;
  float life = aMotion.w;
  vStoneTint = aTint.rgb;
  if (time >= 0.0 && time < life) {
    float rest = aShape.w;
    float drop = max(0.0, aMotion.y * aMotion.y + 2.0 * GRAVITY * (aStart.y - rest));
    float fall = (aMotion.y + sqrt(drop)) / GRAVITY;
    float landing = max(0.0, GRAVITY * fall - aMotion.y);
    float bounce = landing > 0.8 ? landing * 0.28 : 0.0;
    float hop = 2.0 * bounce / GRAVITY;
    float inAir = min(time, fall);
    float hopping = clamp(time - fall, 0.0, hop);
    vec3 centre = aStart.xyz;
    centre.xz += aMotion.xz * (inAir + 0.55 * hopping);
    centre.y = time < fall
      ? aStart.y + aMotion.y * time - 0.5 * GRAVITY * time * time
      : rest + bounce * hopping - 0.5 * GRAVITY * hopping * hopping;
    float rate = length(aForce.xyz);
    float angle = aForce.w + rate * (inAir + 0.45 * hopping);
    vec3 axis = aForce.xyz / rate;
    float isStill = step(dot(aMotion.xyz, aMotion.xyz), 0.0001);
    float grow = mix(1.0, smoothstep(0.0, 0.25, time), isStill);
    vec3 corner = position * aShape.xyz * smoothstep(0.0, 0.45, life - time) * grow;
    transformed = centre + corner * cos(angle) + cross(axis, corner) * sin(angle)
      + axis * dot(axis, corner) * (1.0 - cos(angle));
  }
}
