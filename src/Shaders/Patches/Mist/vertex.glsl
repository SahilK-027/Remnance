vMistDepth = -mvPosition.z;
vec3 mistOrigin = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
vec3 mistWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
vMistElevation = normalize(mistWorld - cameraPosition).y;
float mistDistance = distance(mistOrigin.xz, uMistCenter.xz);
vMistEdge = 1.0 - smoothstep(uMistRadius * uMistFade.z, uMistRadius, mistDistance);
