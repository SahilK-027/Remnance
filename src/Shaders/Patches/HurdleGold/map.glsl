float gilded = uGilding.x * smoothstep(0.0, uGilding.y, vGlow);
float shade = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
diffuseColor.rgb = mix(diffuseColor.rgb, uGold * (0.45 + 0.9 * shade), gilded);
