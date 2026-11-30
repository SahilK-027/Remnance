#include <normal_fragment_begin>
vec2 reliefGradient = reliefSlope(vTrailWorld);
normal = normalize(normal + vec3(-reliefGradient.x, 0.0, -reliefGradient.y) * uNormalPush);
