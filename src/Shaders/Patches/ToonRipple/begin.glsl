vec3 rippleLifted = (modelMatrix * vec4(transformed, 1.0)).xyz;
float rippleSlide = (rippleLifted.y - uWaterLevel) / max(cameraPosition.y - rippleLifted.y, 0.3);
vRippleWorld = rippleLifted.xz + (rippleLifted.xz - cameraPosition.xz) * rippleSlide;
vRippleUv = (vRippleWorld - uRegion.xy) / uRegion.z;
vRippleUv.y = 1.0 - vRippleUv.y;
