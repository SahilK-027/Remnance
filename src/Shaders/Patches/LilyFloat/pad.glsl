float baseX = instanceMatrix[3][0];
float baseZ = instanceMatrix[3][2];
float phase = baseX * 0.09 + baseZ * 0.07 + aPhase;
float phaseB = baseX * 0.1179 + baseZ * 0.0609 + aPhase * 0.7;
float frequency = aFrequency;
float amplitude = aAmplitude;

float yaw = sin(uTime * 0.04 * TAU * frequency + phase) * 0.07 * amplitude;
float cosYaw = cos(yaw);
float sinYaw = sin(yaw);
transformed.xz = vec2(transformed.x * cosYaw - transformed.z * sinYaw, transformed.x * sinYaw + transformed.z * cosYaw);

float rockPitch = sin(uTime * 0.21 * TAU * frequency + phase) * 0.07 * amplitude;
float rockRoll = cos(uTime * 0.18 * TAU * frequency + phaseB) * 0.055 * amplitude;
transformed.y += transformed.x * rockRoll + transformed.z * rockPitch;

float driftX = sin(uTime * 0.048 * TAU * frequency + phase) * 0.20 * amplitude
             + sin(uTime * 0.029 * TAU * frequency + phaseB + 1.3) * 0.08 * amplitude;
float driftZ = cos(uTime * 0.048 * TAU * frequency + phase + 0.9) * 0.15 * amplitude
             + cos(uTime * 0.029 * TAU * frequency + phaseB) * 0.07 * amplitude;
float bobY = sin(uTime * 0.16 * TAU * frequency + phase) * 0.018 * amplitude
           + sin(uTime * 0.10 * TAU * frequency + phaseB) * 0.010 * amplitude;
transformed += vec3(driftX, bobY, driftZ);

vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
mvPosition.xz += pushFromPlayer(vec2(baseX, baseZ));
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;
