float wolfRim = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.0);
gl_FragColor.rgb += uEdge * uFlash * (0.25 + 0.9 * wolfRim) + uEdge * wolfEdge * 2.2;
