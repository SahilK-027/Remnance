#include "../Trail/ground.glsl"
float printedHeight = groundHeight + reliefAt(patchWorld);
vec3 objectNormal = normalize(vec3(-(heightEast - printedHeight) / normalStep, 1.0, -(heightSouth - printedHeight) / normalStep));
vSandSlope = length(vec2(heightEast - printedHeight, heightSouth - printedHeight)) / normalStep;
float surfaceHeight = printedHeight + uLift;
