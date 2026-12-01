totalEmissiveRadiance *= vGlow;
totalEmissiveRadiance += diffuseColor.rgb * (uGlowColor * vGlow * vLanternReach * uSelfLight + uBodyLift * uFade);
