float underwaterAmount = smoothstep(uUnderwaterTransition, -uUnderwaterTransition, vWaterlineWorld.y - waterlineSurface);
vec3 underwaterColor = mix(gl_FragColor.rgb, gl_FragColor.rgb * uUnderwaterTint, underwaterAmount * 0.6);
gl_FragColor.rgb = mix(underwaterColor, underwaterColor * (1.0 - uUnderwaterDarkness), underwaterAmount);
