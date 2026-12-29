float wolfCut = uCutDirection * (uCutY - (vWolfWorld.y + (solidNoise(vWolfWorld * 18.0) - 0.5) * 0.08));
if (uCutOn > 0.5 && wolfCut < 0.0) discard;
float wolfEdge = uCutOn * (1.0 - smoothstep(0.0, 0.05, wolfCut));
