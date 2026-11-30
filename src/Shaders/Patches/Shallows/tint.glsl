vec2 shallowOrigin = instanceMatrix[3].xz;
float shallowHash = fract(sin(dot(shallowOrigin, vec2(12.9898, 78.233))) * 43758.5453);
vShallowTint = mix(uTintLow, uTintHigh, shallowHash);
