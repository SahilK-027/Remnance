float crownGrow = 1.0 - pow(1.0 - uProgress, 3.0);
float crownRadius = mix(uR0, uR1, crownGrow);
float crownAngle = atan(position.z, position.x);
float crownSeed = uSeed * 6.2831;
float crownWobble = 0.13 * sin(crownAngle * 2.0 + crownSeed)
                  + 0.08 * sin(crownAngle * 3.0 - crownSeed * 1.7)
                  + 0.05 * sin(crownAngle * 5.0 + crownSeed * 2.3);
float crownReach = crownRadius * (1.0 + crownWobble * (0.3 + 0.7 * crownGrow));
crownReach *= 1.0 + position.y * (0.12 + 0.25 * crownGrow) * (0.7 + 0.6 * sin(crownAngle * 4.0 - crownSeed));
vec3 transformed = vec3(position.x * crownReach, aGround + (position.y - 0.15) * uH, position.z * crownReach);
vDustUv = uv;
