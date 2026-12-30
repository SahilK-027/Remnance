#include "../../Chunks/flatLight.glsl"
uniform sampler2D uBarkFrom;
uniform sampler2D uBarkTo;

const float BARK_FROM = 3.0; // the trunk lies past this height on its sheet, the leaves below 1
const vec3 BARK_SHADE = vec3(0.52, 0.47, 0.5);
