vec2 patchWorld = (modelMatrix * vec4(position, 1.0)).xz;
float groundHeight = groundAt(patchWorld);
float normalStep = 0.75;
float heightEast = groundAt(patchWorld + vec2(normalStep, 0.0));
float heightSouth = groundAt(patchWorld + vec2(0.0, normalStep));
