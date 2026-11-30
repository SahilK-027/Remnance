#include <color_fragment>
float part = vPlant.x;
float bend = vPlant.y;
float shade = vPlant.z;
vec3 plantColor;
if (part < 0.5) {
  plantColor = uStemColor * (0.85 + 0.3 * shade) * mix(0.68, 1.0, smoothstep(0.0, 0.6, bend));
} else if (part < 1.5) {
#if defined(KIND_DAISY) || defined(KIND_CARPET)
  plantColor = vPick < 0.5 ? uPetalA : (vPick < 1.5 ? uPetalB : (vPick < 2.5 ? uPetalC : uPetalD));
  #if defined(KIND_DAISY)
  plantColor = mix(plantColor, uPetalB, step(1.0 - uPetalMix, shade));
  #else
  plantColor *= 0.9 + 0.2 * shade;
  #endif
#elif defined(KIND_HERB)
  plantColor = mix(uPetalA, uPetalB, vPick) * (0.8 + 0.3 * bend);
#else
  plantColor = uPetalA * (0.85 + 0.25 * bend);
#endif
} else {
  plantColor = uCenterColor;
}
diffuseColor.rgb = plantColor;
