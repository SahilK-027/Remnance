float baseX = instanceMatrix[3][0];
float baseZ = instanceMatrix[3][2];
float phase = baseX * 0.09 + baseZ * 0.07 + aPhase;
float phaseB = baseX * 0.1179 + baseZ * 0.0609 + aPhase * 0.7;
float frequency = aFrequency;
float amplitude = aAmplitude;

float stemFactor = clamp(transformed.y * 0.6, 0.0, 1.0);
transformed.x += sin(uTime * 0.28 * TAU * frequency + phase) * 0.055 * amplitude * stemFactor;
transformed.z += cos(uTime * 0.25 * TAU * frequency + phaseB * 0.9) * 0.040 * amplitude * stemFactor;

float driftX = sin(uTime * 0.048 * TAU * frequency + phase) * 0.18 * amplitude
             + sin(uTime * 0.031 * TAU * frequency + phaseB + 1.3) * 0.07 * amplitude;
float driftZ = cos(uTime * 0.048 * TAU * frequency + phase + 0.9) * 0.14 * amplitude
             + cos(uTime * 0.031 * TAU * frequency + phaseB) * 0.06 * amplitude;
float bobY = sin(uTime * 0.16 * TAU * frequency + phase) * 0.022 * amplitude
           + sin(uTime * 0.10 * TAU * frequency + phaseB) * 0.012 * amplitude;
transformed += vec3(driftX, bobY, driftZ);

vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
mvPosition.xz += pushFromPlayer(vec2(baseX, baseZ));
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;
