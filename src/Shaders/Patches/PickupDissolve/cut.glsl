float dissolveMine = uDissolveInstance < 0.0 ? 1.0 : 1.0 - step(0.5, abs(vDissolveInstance - uDissolveInstance));
float dissolveActive = uDissolveOn * dissolveMine;
float dissolveDepth = uDissolveCut - (vDissolvePosition.y + (dissolveNoise(vDissolvePosition * uDissolveShape.x) - 0.5) * uDissolveShape.y);
if (dissolveActive > 0.5 && dissolveDepth > 0.0) discard;
float dissolveEdge = dissolveActive * (1.0 - smoothstep(0.0, uDissolveShape.z, -dissolveDepth));
