diffuseColor.a *= smoothstep(uMistFade.x, uMistFade.y, vMistDepth) * vMistEdge;
diffuseColor.a *= mix(1.0, uMistTune.y, smoothstep(0.0, 0.3, vMistElevation));
#include <alphatest_fragment>
