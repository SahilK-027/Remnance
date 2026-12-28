uniform vec4 uRegion; // xy = field origin (world xz), z = side (m), w = 1 when valid
uniform float uWaterLevel;

varying vec2 vRippleUv;
varying vec2 vRippleWorld; // where the eye meets the water itself, under the lifted overlay
