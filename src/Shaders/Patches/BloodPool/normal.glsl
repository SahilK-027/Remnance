float poolShimmer = (1.0 - uDry) * 0.22;
vec2 poolRipple = (vPoolUv - 0.5) * 12.0 + uSeed;
float poolRippleX = planeNoise(poolRipple + vec2(uTime * 0.6, 0.0)) - planeNoise(poolRipple + vec2(0.0, uTime * 0.45) + 3.1);
float poolRippleY = planeNoise(poolRipple * 1.3 - vec2(uTime * 0.5, 0.2)) - planeNoise(poolRipple * 0.8 + vec2(1.7, uTime * 0.4));
normal = normalize(normal + vec3(poolRippleX, poolRippleY, 0.0) * poolShimmer);
