float growT = clamp((uGrowTime - aSpawnT) / 0.6, 0.0, 1.0);
growT = 1.0 - (1.0 - growT) * (1.0 - growT) * (1.0 - growT);
transformed.xz *= growT;
transformed.y = (transformed.y + uTreeHalfHeight) * growT - uTreeHalfHeight;

float fadeIn = clamp((uGrowTime - aFadeInT) / 0.35, 0.0, 1.0);
float fadeOut = aFadeOutT < -999.0
  ? 1.0
  : 1.0 - clamp((uGrowTime - aFadeOutT) / 0.35, 0.0, 1.0);
vLodVisibility = min(fadeIn, fadeOut);
vLodFadingOut = aFadeOutT < -999.0 ? 0.0 : 1.0;

float treeLift = (position.y + uTreeHalfHeight) / (uTreeHalfHeight * 2.0);
vTreeBurn = vec2(burnAt(instanceMatrix[3].xz).a, smoothstep(uLeavesFrom - 0.05, uLeavesFrom, treeLift));
