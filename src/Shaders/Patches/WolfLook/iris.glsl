float wolfIris = smoothstep(0.12, 0.38, max(diffuseColor.r, diffuseColor.g));
diffuseColor.rgb = mix(vec3(0.015), uIris, wolfIris);
